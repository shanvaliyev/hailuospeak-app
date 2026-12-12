use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("subtopics", |table| {
            table.id();
            table.foreign_id("topic_id").constrained().cascade_on_delete();
            table.string("name");
            table.integer("position");
            table.timestamps();

            table.unique(["topic_id", "name"]);
        })
        .await?;

    tx.schema()
        .alter("lessons", |table| {
            table.rename_column("training_focus", "tags");
            table
                .foreign_id("subtopic_id")
                .nullable()
                .constrained()
                .restrict_on_delete();
        })
        .await?;

    // Lessons used to sit directly in their topic. Each topic's lessons start out in one "General" subtopic, for
    // an admin to sort into real ones.
    tx.query(
        "INSERT INTO subtopics (topic_id, name, position, created_at, updated_at)
         SELECT DISTINCT topic_id, 'General', 1, now(), now() FROM lessons",
    )
    .statement()
    .await?;
    tx.query(
        "UPDATE lessons SET subtopic_id = subtopics.id FROM subtopics WHERE subtopics.topic_id = lessons.topic_id",
    )
    .statement()
    .await?;

    tx.schema()
        .alter("lessons", |table| {
            table.foreign_id("subtopic_id").change();
        })
        .await
}
