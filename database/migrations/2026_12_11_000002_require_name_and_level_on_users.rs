use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    // Accounts used to exist before onboarding was answered. A nameless one gets a placeholder, and a missing
    // level becomes the "Beginner" the app already showed for it.
    tx.query("UPDATE users SET name = 'Learner' WHERE name IS NULL")
        .update()
        .await?;
    tx.query("UPDATE users SET level = 'beginner' WHERE level IS NULL")
        .update()
        .await?;

    tx.schema()
        .alter("users", |table| {
            table.string("name").change();
            table.string("level").change();
        })
        .await
}
