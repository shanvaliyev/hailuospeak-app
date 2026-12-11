use app::models::{Difficulty, Lesson, LessonStatus, Role, Topic, User};
use laravel::model::create;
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
