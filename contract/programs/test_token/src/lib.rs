use anchor_lang::prelude::*;

// Replace with the address `anchor build` / `anchor keys list` gives you,
// and keep it in sync with Anchor.toml.
declare_id!("3FeUuCtVQ6NzHifvJtEJvmgQPg6GgB1zcSPfv9sGSv96");

const MAX_NAME_LEN: usize = 32;
const MAX_SYMBOL_LEN: usize = 10;

pub const MINT_STATE_SEED: &[u8] = b"mint_state";
pub const BALANCE_SEED: &[u8] = b"balance";

#[program]
pub mod test_token {
    use super::*;

    /// Equivalent to the Solidity constructor: sets name/symbol, records the
    /// deployer as owner, and mints the initial supply to the deployer.
    pub fn initialize(
        ctx: Context<Initialize>,
        name: String,
        symbol: String,
        initial_supply: u64,
    ) -> Result<()> {
        require!(name.len() <= MAX_NAME_LEN, TestTokenError::NameTooLong);
        require!(symbol.len() <= MAX_SYMBOL_LEN, TestTokenError::SymbolTooLong);

        let mint_state = &mut ctx.accounts.mint_state;
        mint_state.owner = ctx.accounts.owner.key();
        mint_state.name = name;
        mint_state.symbol = symbol;
        mint_state.total_supply = initial_supply;
        mint_state.bump = ctx.bumps.mint_state;

        let owner_balance = &mut ctx.accounts.owner_balance;
        owner_balance.owner = ctx.accounts.owner.key();
        owner_balance.amount = initial_supply;
        owner_balance.bump = ctx.bumps.owner_balance;

        Ok(())
    }

    /// Equivalent to `mint(address to, uint256 amount)` — owner only.
    pub fn mint(ctx: Context<Mint>, amount: u64) -> Result<()> {
        require!(amount > 0, TestTokenError::InvalidAmount);

        let mint_state = &mut ctx.accounts.mint_state;
        mint_state.total_supply = mint_state
            .total_supply
            .checked_add(amount)
            .ok_or(TestTokenError::Overflow)?;

        let to_balance = &mut ctx.accounts.to_balance;
        to_balance.owner = ctx.accounts.to.key();
        to_balance.amount = to_balance
            .amount
            .checked_add(amount)
            .ok_or(TestTokenError::Overflow)?;
        to_balance.bump = ctx.bumps.to_balance;

        Ok(())
    }

    /// Equivalent to `burn(uint256 amount)` — burns from the caller's own balance.
    pub fn burn(ctx: Context<Burn>, amount: u64) -> Result<()> {
        require!(amount > 0, TestTokenError::InvalidAmount);

        let user_balance = &mut ctx.accounts.user_balance;
        require!(user_balance.amount >= amount, TestTokenError::InsufficientBalance);
        user_balance.amount = user_balance
            .amount
            .checked_sub(amount)
            .ok_or(TestTokenError::Overflow)?;

        let mint_state = &mut ctx.accounts.mint_state;
        mint_state.total_supply = mint_state
            .total_supply
            .checked_sub(amount)
            .ok_or(TestTokenError::Overflow)?;

        Ok(())
    }
}

// ---------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------

#[derive(Accounts)]
#[instruction(name: String, symbol: String, initial_supply: u64)]
pub struct Initialize<'info> {
    #[account(
        init,
        payer = owner,
        space = MintState::SPACE,
        seeds = [MINT_STATE_SEED],
        bump
    )]
    pub mint_state: Account<'info, MintState>,

    #[account(
        init,
        payer = owner,
        space = UserBalance::SPACE,
        seeds = [BALANCE_SEED, mint_state.key().as_ref(), owner.key().as_ref()],
        bump
    )]
    pub owner_balance: Account<'info, UserBalance>,

    #[account(mut)]
    pub owner: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Mint<'info> {
    #[account(
        mut,
        seeds = [MINT_STATE_SEED],
        bump = mint_state.bump,
        has_one = owner @ TestTokenError::NotOwner
    )]
    pub mint_state: Account<'info, MintState>,

    #[account(mut)]
    pub owner: Signer<'info>,

    /// CHECK: this is just the recipient's public key, used to derive their
    /// balance PDA. It does not need to sign and doesn't need to exist yet.
    pub to: UncheckedAccount<'info>,

    #[account(
        init_if_needed,
        payer = owner,
        space = UserBalance::SPACE,
        seeds = [BALANCE_SEED, mint_state.key().as_ref(), to.key().as_ref()],
        bump
    )]
    pub to_balance: Account<'info, UserBalance>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Burn<'info> {
    #[account(mut, seeds = [MINT_STATE_SEED], bump = mint_state.bump)]
    pub mint_state: Account<'info, MintState>,

    #[account(mut)]
    pub user: Signer<'info>,

    #[account(
        mut,
        seeds = [BALANCE_SEED, mint_state.key().as_ref(), user.key().as_ref()],
        bump = user_balance.bump,
        has_one = owner @ TestTokenError::NotBalanceOwner,
        constraint = user_balance.owner == user.key() @ TestTokenError::NotBalanceOwner
    )]
    pub user_balance: Account<'info, UserBalance>,

    /// CHECK: only used to satisfy the has_one constraint above; must equal `user`.
    pub owner: UncheckedAccount<'info>,
}

// ---------------------------------------------------------------------
// State
// ---------------------------------------------------------------------

#[account]
pub struct MintState {
    pub owner: Pubkey,
    pub name: String,
    pub symbol: String,
    pub total_supply: u64,
    pub bump: u8,
}

impl MintState {
    // discriminator + owner + (4 + name) + (4 + symbol) + total_supply + bump
    pub const SPACE: usize = 8 + 32 + (4 + MAX_NAME_LEN) + (4 + MAX_SYMBOL_LEN) + 8 + 1;
}

#[account]
pub struct UserBalance {
    pub owner: Pubkey,
    pub amount: u64,
    pub bump: u8,
}

impl UserBalance {
    // discriminator + owner + amount + bump
    pub const SPACE: usize = 8 + 32 + 8 + 1;
}

// ---------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------

#[error_code]
pub enum TestTokenError {
    #[msg("Only the owner can perform this action")]
    NotOwner,
    #[msg("This balance account does not belong to the signer")]
    NotBalanceOwner,
    #[msg("Amount must be greater than zero")]
    InvalidAmount,
    #[msg("Insufficient balance")]
    InsufficientBalance,
    #[msg("Name exceeds max length")]
    NameTooLong,
    #[msg("Symbol exceeds max length")]
    SymbolTooLong,
    #[msg("Arithmetic overflow")]
    Overflow,
}
