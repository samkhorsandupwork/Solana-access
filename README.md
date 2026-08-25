# Skill Test: Solana Smart Contract Development and Backend Integration (Anchor / Rust version)

Rust + Anchor re-implementation of the original Solidity skill test (`TestToken` / `STT`).
The Node.js/Express backend is the root project; the Anchor program lives in `program/`.

Because Solana's account model is fundamentally different from the EVM's, this is
**not** a line-for-line port of the Solidity contract — it satisfies the same
behavioral requirements with idiomatic Solana patterns:

| Solidity requirement                            | Solana / Anchor equivalent                                                    |
|---------------------------------------------------|----------------------------------------------------------------------------------|
| ERC20 `TestToken` (`STT`), 1000 initial supply     | `initialize` instruction creates a `MintState` PDA holding name/symbol/supply    |
| `onlyOwner` via OpenZeppelin `Ownable`             | `MintState.owner`, checked with an Anchor `has_one = owner` constraint          |
| `mint(to, amount)` — owner only                    | `mint` instruction, signer must equal `mint_state.owner`                        |
| `burn(amount)` — caller burns own tokens           | `burn` instruction, burns from the signer's own `UserBalance` PDA               |
| `balanceOf(address)`                               | Reading the `UserBalance` PDA for that address (no instruction needed)          |

## Project layout

```
test-token-backend/              # Node.js/Express project (root)
├── package.json
├── .env.example
├── .gitignore
├── Dockerfile
├── src/
│   ├── index.js                 # process entrypoint (calls app.listen)
│   ├── app.js                   # express app factory (used by index.js and tests)
│   ├── config.js                # env loading/validation
│   ├── constants.js             # PDA seeds shared with the on-chain program
│   ├── idl.json                 # Anchor IDL for the deployed program
│   ├── routes/
│   │   ├── healthRoutes.js      # GET /health
│   │   └── tokenRoutes.js       # POST /mint, POST /burn, GET /balance/:address, GET /token
│   ├── controllers/
│   │   └── tokenController.js   # HTTP req/res glue
│   ├── services/
│   │   ├── solanaConnection.js  # Connection/Provider/Program singleton, PDA derivation
│   │   └── tokenService.js      # business logic + program-usability checks
│   ├── middlewares/
│   │   ├── asyncHandler.js      # forwards rejected promises to Express's error handler
│   │   └── errorHandler.js      # central error -> JSON response mapping
│   └── utils/
│       ├── ApiError.js          # HTTP-status-aware error class
│       ├── validators.js        # pure input validation (unit-tested)
│       └── logger.js
├── scripts/
│   └── initializeToken.js       # standalone script: runs the on-chain `initialize` ix
├── tests/
│   ├── validators.test.js       # unit tests, no network needed
│   └── api.test.js              # supertest integration tests against the validation layer
├── postman/
│   └── TestToken.postman_collection.json
└── contract/                     # Anchor workspace (Rust program), as a subfolder
    ├── Anchor.toml
    ├── Cargo.toml
    ├── programs/test_token/src/lib.rs
    └── tests/test_token.ts      # anchor-test-suite: initialize + mint + burn
```

## Part 1 — Build & deploy the contract (`program/`)

Requires: Rust, Solana CLI, Anchor CLI (`avm install latest && avm use latest`).

```bash
cd program
anchor build
solana address -k target/deploy/test_token-keypair.json   # your program id
```

Put that id into `program/programs/test_token/src/lib.rs` (`declare_id!`) and
`program/Anchor.toml` (`[programs.devnet]`), then:

```bash
anchor build
anchor deploy --provider.cluster devnet
cp target/idl/test_token.json ../src/idl.json
```

## Part 2 — Run the backend (project root)

```bash
cp .env.example .env
# fill in PROGRAM_ID, OWNER_SECRET_KEY (base58 secret key of the deployer/owner wallet), RPC_URL
npm install

npm run initialize   # one-time: creates MintState + mints the 1000 initial supply
npm start             # or: npm run dev
```

### Endpoints

- `POST /mint` — `{ "to": "<base58 pubkey>", "amount": 50 }`
- `POST /burn` — `{ "amount": 20 }` (burns from the backend's configured owner wallet)
- `GET /balance/:address` — `{ "balance": 100 }`
- `GET /token` — bonus endpoint: `{ "name", "symbol", "totalSupply", "owner" }`
- `GET /health` — `{ "status": "ok" }`

A ready-to-import Postman collection is in `postman/TestToken.postman_collection.json`.

### Tests

```bash
npm test
```

Runs offline against the validation layer (bad addresses, bad amounts,
malformed JSON) using Node's built-in test runner + supertest — no live
cluster required. End-to-end program behavior (initialize/mint/burn against
a real validator) is covered separately by `program/tests/test_token.ts`
(`cd program && anchor test`).

### Docker

```bash
docker build -t test-token-backend .
docker run --env-file .env -p 3000:3000 test-token-backend
```

### Error handling

Before touching the network, the backend validates request bodies (address
format, positive-integer amounts) and returns `400` immediately. Before any
mint/burn/balance call, it also confirms:

- `PROGRAM_ID` is a syntactically valid address
- an account actually exists there on-chain (`400` if not — wrong/undeployed address)
- that account is executable (`400` if it's just a wallet, not a program)
- the `MintState` PDA has been initialized (`400` with instructions to run `npm run initialize` if not)
- the RPC endpoint is reachable at all (`502` if not)

Every failure path returns clean JSON (`{ "error": "..." }`) instead of a
stack trace or a hung request — see `src/middlewares/errorHandler.js` and
`src/services/tokenService.js`.
