use app::models::{Collection, Difficulty, Lesson, LessonStatus, Role, Sentence, Topic, User};
use laravel::http::client::Attachment;
use laravel::model::create;
use laravel::storage;
use laravel::testing::prelude::*;

async fn admin() -> laravel::Result<User> {
    create!(User {
        phone_number: "13800000001",
        role: Role::Admin
    })
    .await
}

async fn lesson_in(topic: &Topic, status: LessonStatus) -> laravel::Result<Lesson> {
    create!(Lesson {
        topic,
        title: "Ordering Coffee",
        difficulty: Difficulty::A2,
        status,
        position: 1,
    })
    .await
}

/// The smallest file the upload rules accept as audio: a WAV header with one second of silence.
fn wav() -> Attachment {
    let samples = vec![0u8; 8000];
    let mut bytes = Vec::new();
    bytes.extend(b"RIFF");
    bytes.extend((36 + samples.len() as u32).to_le_bytes());
    bytes.extend(b"WAVEfmt ");
    bytes.extend(16u32.to_le_bytes());
    bytes.extend(1u16.to_le_bytes());
    bytes.extend(1u16.to_le_bytes());
    bytes.extend(8000u32.to_le_bytes());
    bytes.extend(8000u32.to_le_bytes());
    bytes.extend(1u16.to_le_bytes());
    bytes.extend(8u16.to_le_bytes());
    bytes.extend(b"data");
    bytes.extend((samples.len() as u32).to_le_bytes());
    bytes.extend(samples);

    Attachment::from_data(bytes, "coffee.wav")
}

#[laravel::test]
async fn learners_cannot_open_the_studio(app: Application) -> laravel::Result<()> {
    let learner = create!(User {
        phone_number: "13800000002"
    })
    .await?;

    app.get("/admin/lessons").acting_as(&learner).await.assert_not_found();

    Ok(())
}

#[laravel::test]
async fn a_lesson_is_created_with_its_audio_sentences_and_a_new_topic(app: Application) -> laravel::Result<()> {
    let admin = admin().await?;
    let collection = create!(Collection {
        name: "Everyday Basics",
        position: 1
    })
    .await?;
    let disk = storage::fake("local")?;

    app.post("/admin/lessons")
        .acting_as(&admin)
        .attach("audio", wav())
        .form([
            ("title", "Ordering Coffee"),
            ("chinese_title", ""),
            ("topic_name", "Cafes"),
            ("difficulty", "a2"),
            ("duration_minutes", ""),
            ("highlighted", "1"),
            ("status", "draft"),
            ("collection_ids[0]", collection.id.to_string().as_str()),
            ("sentences[0][id]", ""),
            ("sentences[0][english_text]", "A latte, please."),
            ("sentences[0][chinese_text]", "请给我一杯拿铁。"),
            ("sentences[0][featured_words][0]", "latte"),
            ("sentences[0][start_seconds]", "0.120"),
            ("sentences[0][end_seconds]", "1.480"),
            ("sentences[1][id]", ""),
            ("sentences[1][english_text]", "For here or to go?"),
            ("sentences[1][speaker_name]", "Barista"),
            ("sentences[1][start_seconds]", ""),
            ("sentences[1][end_seconds]", ""),
        ])
        .await
        .assert_redirect();

    let topic = Topic::query().filter(Topic::name.eq("Cafes")).first_or_fail().await?;
    let lesson = Lesson::query()
        .filter(Lesson::topic_id.eq(topic.id))
        .first_or_fail()
        .await?;
    assert_eq!(lesson.status, LessonStatus::Draft);
    assert!(lesson.highlighted);
    assert_eq!(lesson.sentence_count, 2);
    assert_eq!(lesson.chinese_title, None);
    disk.assert_exists(lesson.audio_path.as_deref().expect("the audio was stored"))
        .await;

    let sentences = lesson.sentences().order_by(Sentence::position).get().await?;
    assert_eq!(sentences[0].featured_words.0, ["latte"]);
    assert_eq!(
        (sentences[0].start_seconds, sentences[0].end_seconds),
        (Some(0.12), Some(1.48))
    );
    assert_eq!(sentences[1].speaker_name.as_deref(), Some("Barista"));
    assert_eq!(sentences[1].start_seconds, None);

    app.assert_database_has(
        "collection_lesson",
        json!({ "collection_id": collection.id, "lesson_id": lesson.id }),
    )
    .await;

    Ok(())
}

#[laravel::test]
async fn saving_a_lesson_syncs_its_sentences_and_publishes_it(app: Application) -> laravel::Result<()> {
    let admin = admin().await?;
    let topic = create!(Topic {
        name: "Cafes",
        position: 1
    })
    .await?;
    let lesson = lesson_in(&topic, LessonStatus::Draft).await?;
    let kept = create!(Sentence {
        lesson: &lesson,
        position: 1,
        english_text: "A latte, please."
    })
    .await?;
    let removed = create!(Sentence {
        lesson: &lesson,
        position: 2,
        english_text: "Thanks."
    })
    .await?;

    app.post(format!("/admin/lessons/{}", lesson.id))
        .acting_as(&admin)
        .form([
            ("_method", "put"),
            ("title", "Ordering Coffee"),
            ("topic_name", "Cafes"),
            ("difficulty", "b1"),
            ("status", "published"),
            ("sentences[0][english_text]", "Hi there."),
            ("sentences[1][id]", kept.id.to_string().as_str()),
            ("sentences[1][english_text]", "An oat latte, please."),
        ])
        .await
        .assert_redirect();

    let lesson = Lesson::find_or_fail(lesson.id).await?;
    assert_eq!(lesson.status, LessonStatus::Published);
    assert_eq!(lesson.topic_id, topic.id);
    assert_eq!(Topic::query().count().await?, 1);

    let sentences = lesson.sentences().order_by(Sentence::position).get().await?;
    let texts: Vec<&str> = sentences
        .iter()
        .map(|sentence| sentence.english_text.as_str())
        .collect();
    assert_eq!(texts, ["Hi there.", "An oat latte, please."]);
    assert_eq!(sentences[1].id, kept.id);
    app.assert_model_missing(&removed).await;

    Ok(())
}

#[laravel::test]
async fn a_sentence_must_end_after_it_starts(app: Application) -> laravel::Result<()> {
    let admin = admin().await?;

    app.post("/admin/lessons")
        .acting_as(&admin)
        .form([
            ("title", "Ordering Coffee"),
            ("topic_name", "Cafes"),
            ("difficulty", "a2"),
            ("status", "draft"),
            ("sentences[0][english_text]", "A latte, please."),
            ("sentences[0][start_seconds]", "2.5"),
            ("sentences[0][end_seconds]", "2.5"),
        ])
        .await
        .assert_invalid(&["sentences.0.end_seconds"]);

    app.assert_database_count("lessons", 0).await;
    app.assert_database_count("topics", 0).await;

    Ok(())
}

#[laravel::test]
async fn a_lesson_needs_a_sentence(app: Application) -> laravel::Result<()> {
    let admin = admin().await?;

    app.post("/admin/lessons")
        .acting_as(&admin)
        .form([
            ("title", "Ordering Coffee"),
            ("topic_name", "Cafes"),
            ("difficulty", "a2"),
            ("status", "draft"),
        ])
        .await
        .assert_invalid(&["sentences"]);

    Ok(())
}

#[laravel::test]
async fn unpublishing_a_topic_drafts_its_live_lessons(app: Application) -> laravel::Result<()> {
    let admin = admin().await?;
    let topic = create!(Topic {
        name: "Cafes",
        position: 1
    })
    .await?;
    let other = create!(Topic {
        name: "Travel",
        position: 2
    })
    .await?;
    let live = lesson_in(&topic, LessonStatus::Published).await?;
    let elsewhere = lesson_in(&other, LessonStatus::Published).await?;

    app.delete(format!("/admin/topics/{}/publication", topic.id))
        .acting_as(&admin)
        .await
        .assert_redirect();

    assert_eq!(Lesson::find_or_fail(live.id).await?.status, LessonStatus::Draft);
    assert_eq!(
        Lesson::find_or_fail(elsewhere.id).await?.status,
        LessonStatus::Published
    );

    Ok(())
}
