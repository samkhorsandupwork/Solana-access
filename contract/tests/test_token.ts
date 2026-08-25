import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { PublicKey } from "@solana/web3.js";
import { assert } from "chai";
import { TestToken } from "../target/types/test_token";

describe("test_token", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.TestToken as Program<TestToken>;
  const owner = provider.wallet as anchor.Wallet;

  const [mintStatePda] = PublicKey.findProgramAddressSync(
    [Buffer.from("mint_state")],
    program.programId
  );
  const [ownerBalancePda] = PublicKey.findProgramAddressSync(
    [Buffer.from("balance"), mintStatePda.toBuffer(), owner.publicKey.toBuffer()],
    program.programId
  );

  it("initializes TestToken (STT) with 1000 initial supply to the deployer", async () => {
    await program.methods
      .initialize("TestToken", "STT", new anchor.BN(1000))
      .accounts({
        mintState: mintStatePda,
        ownerBalance: ownerBalancePda,
        owner: owner.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    const mintState = await program.account.mintState.fetch(mintStatePda);
    assert.equal(mintState.name, "TestToken");
    assert.equal(mintState.symbol, "STT");
    assert.equal(mintState.totalSupply.toNumber(), 1000);

    const ownerBalance = await program.account.userBalance.fetch(ownerBalancePda);
    assert.equal(ownerBalance.amount.toNumber(), 1000);
  });

  it("mints tokens to a recipient (owner only)", async () => {
    const recipient = anchor.web3.Keypair.generate();
    const [recipientBalancePda] = PublicKey.findProgramAddressSync(
      [Buffer.from("balance"), mintStatePda.toBuffer(), recipient.publicKey.toBuffer()],
      program.programId
    );

    await program.methods
      .mint(new anchor.BN(50))
      .accounts({
        mintState: mintStatePda,
        owner: owner.publicKey,
        to: recipient.publicKey,
        toBalance: recipientBalancePda,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    const recipientBalance = await program.account.userBalance.fetch(recipientBalancePda);
    assert.equal(recipientBalance.amount.toNumber(), 50);
  });

  it("burns tokens from the caller's own balance", async () => {
    await program.methods
      .burn(new anchor.BN(20))
      .accounts({
        mintState: mintStatePda,
        user: owner.publicKey,
        userBalance: ownerBalancePda,
        owner: owner.publicKey,
      })
      .rpc();

    const ownerBalance = await program.account.userBalance.fetch(ownerBalancePda);
    assert.equal(ownerBalance.amount.toNumber(), 980);
  });
});
