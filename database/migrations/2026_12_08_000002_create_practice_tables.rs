use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("attempts", |table| {
            table.id();
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.foreign_id("lesson_id").constrained().restrict_on_delete();
            table.timestamp("started_at");
            table.timestamp("completed_at").nullable();
            table.timestamps();

            table.index(["user_id", "lesson_id", "started_at"]);
        })
        .await?;

    tx.schema()
        .create("recordings", |table| {
            table.id();
            table.foreign_id("attempt_id").constrained().cascade_on_delete();
            table.foreign_id("sentence_id").constrained().restrict_on_delete();
            table.string("audio_path");
            table.integer("duration_ms");
            table.integer("score").nullable();
            table.jsonb("word_scores").default("[]");
            table.timestamp("recorded_at").index();
            table.timestamps();

            table.unique(["attempt_id", "sentence_id"]);
        })
        .await
}
