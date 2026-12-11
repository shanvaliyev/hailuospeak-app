use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    // `updated_at` becomes the time of a take, so it takes over the dates `recorded_at` held.
    tx.query("UPDATE recordings SET updated_at = recorded_at")
        .update()
        .await?;

    tx.schema()
        .alter("recordings", |table| {
            table.drop_column("recorded_at");
        })
        .await
}
