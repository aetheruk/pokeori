# The Bank of M.O.M.

After **It Hatched!**, the optional one-time introduction appears in Explore → Johto → New Bark Town. Finish it to open the account; you can skip the task entirely without affecting Violet City or story progression.

The account starts empty. By default, 25% of Pokédollars earned from rewards goes into savings, rounded down to a whole Pokédollar per payout. The remainder goes to the wallet. This includes trainer and wild battle rewards, game and task rewards, and duplicate-card payouts. Other currencies, existing wallet cash, costs, losses and withdrawals aren't deposits. The account panel shows the balance and allows a partial or full withdrawal and a toggle for future deposits.

Both balances are updated in one economy transaction. Withdrawals use an action receipt so retrying the same request cannot transfer the funds twice.

Use `{ type: 'mom_bank_balance', count: 500 }` in requirements or criteria to check for at least ₽500 **currently saved** without spending it. Pokégear gifts aren't active yet.

Focused checks: `bun test tests/mom-bank.test.ts tests/requirements-semantics.test.ts tests/reward-task-complete-cascade.test.ts`.
