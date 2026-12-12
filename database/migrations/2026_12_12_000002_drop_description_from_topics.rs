use laravel::db::Transaction;

/// Topic pages no longer open with a description, so nothing shows it.
pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("topics", |table| {
            table.drop_column("description");
        })
        .await
}
