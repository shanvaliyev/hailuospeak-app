use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("topics", |table| {
            table.id();
            table.string("name");
            table.string("description").nullable();
            table.string("icon").default("book");
            table.string("tint").default("blue");
            table.integer("position");
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("lessons", |table| {
            table.id();
            table.foreign_id("topic_id").constrained().restrict_on_delete();
            table.string("title");
            table.string("chinese_title").nullable();
            table.string("description").nullable();
            table.string("difficulty");
            table.integer("duration_minutes").nullable();
            table.integer("sentence_count").default(0);
            table.jsonb("training_focus").default("[]");
            table.boolean("highlighted").default(false);
            table.string("status").default("draft");
            table.integer("position");
            table.string("audio_path").nullable();
            table.timestamps();

            table.index(["status", "topic_id", "position"]);
        })
        .await?;

    tx.schema()
        .create("sentences", |table| {
            table.id();
            table.foreign_id("lesson_id").constrained().cascade_on_delete();
            table.integer("position");
            table.text("english_text");
            table.text("chinese_text").nullable();
            table.jsonb("featured_words").default("[]");
            table.string("speaker_name").nullable();
            table.double("start_seconds").nullable();
            table.double("end_seconds").nullable();
            table.timestamps();

            table.index(["lesson_id", "position"]);
        })
        .await?;

    tx.schema()
        .create("collections", |table| {
            table.id();
            table.string("name");
            table.string("description").nullable();
            table.integer("position");
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("collection_lesson", |table| {
            table.foreign_id("collection_id").constrained().cascade_on_delete();
            table.foreign_id("lesson_id").constrained().cascade_on_delete();

            table.unique(["collection_id", "lesson_id"]);
        })
        .await
}
