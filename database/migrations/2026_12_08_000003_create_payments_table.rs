use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("payments", |table| {
            table.id();
            table.foreign_id("user_id").constrained().restrict_on_delete();
            table.string("plan");
            table.integer("amount_cents");
            table.string("status").default("pending");
            table.string("out_trade_no").unique();
            table.string("trade_no").nullable().unique();
            table.timestamp("paid_at").nullable();
            table.timestamps();
        })
        .await
}
