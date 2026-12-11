use app::models::{Difficulty, Lesson, LessonStatus, Sentence, Topic, User};
use laravel::http::client::{self, Attachment};
use laravel::model::create;
use laravel::storage;
use laravel::testing::prelude::*;

#[laravel::test]
async fn echoing_a_sentence_again_counts_on_the_day_of_the_new_take(app: Application) -> laravel::Result<()> {
    let learner = create!(User {
        phone_number: "13800000003"
    })
    .await?;
    let topic = create!(Topic {
        name: "Cafes",
        position: 1
    })
    .await?;
    let lesson = create!(Lesson {
        topic: &topic,
        title: "Ordering Coffee",
        difficulty: Difficulty::A2,
        status: LessonStatus::Published,
        position: 1,
    })
    .await?;
    let sentence = create!(Sentence {
        lesson: &lesson,
        position: 1,
        english_text: "A latte, please.",
    })
    .await?;
    let _disk = storage::fake("local")?;
    let _speech = client::fake().with("*", json!({ "words": [] }));

    let echo = || {
        app.post(format!("/lessons/{}/recordings", lesson.id))
            .acting_as(&learner)
            .attach("audio", Attachment::from_data(b"take".to_vec(), "take.webm"))
            .form([
                ("sentence_id", sentence.id.to_string().as_str()),
                ("duration_ms", "1200"),
            ])
    };

    app.travel_to(laravel::now().minus(3.days()));
    echo().await.assert_ok();

    app.travel(2.days());
    echo().await.assert_ok();

    // Only the take from yesterday is left: it keeps a streak alive that the first take, three days back, would not.
    app.travel(1.day());
    app.get("/progress")
        .acting_as(&learner)
        .await
        .assert_inertia()
        .component("Progress/Show")
        .equals("sentences_all_time", 1)
        .equals("streak", 1);

    Ok(())
}
