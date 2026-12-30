# Phase 18 — 06. Database Ownership & Transaction Matrix

**Date:** 2026-12-30  
**Mode:** Read-only architecture design — zero production SQL changes performed.  
**Rule:** Exactly **one** module owns writes to each table; other modules read through the owner's repository API or read-only views.

---

## 1. Existing Production Tables (`VERIFIED` via `INFORMATION_SCHEMA` & Phase 16/17)

### `SRO_VT_ACCOUNT` & `SRO_VT_SHARD` (Legacy vSRO Schema — Preserved)
| Table | Write Owner | Allowed Readers | Transaction / Concurrency Rule |
|---|---|---|---|
| `TB_User` | **Auth** | Permission, Admin | Parameterized; never delete while session live |
| `_Char` | **Character State** *(Gold via **Inventory/Economy**)* | Ranking, Party, Guild, Admin | Explicit `sql.Transaction` when paired with `_AccountJID.Gold`, `_CharSkill`, or `_CharSkillMastery` |
| `_CharSkill`, `_CharSkillMastery` | **Character State** (`sistem_stat-ustalik.js`) | Combat | **Live Tx (Ph16)** paired with `_Char.RemainSkillPoint` + per-char write queue |
| `_Inventory`, `_Items` | **Inventory & Economy** (`kalicilik.js`) | Character, Trade, Admin | Per-char serialized queue; migrate `_InventoryForAvatar` only after staging test |
| `_InventoryForAvatar` | **Inventory & Economy** *(staging pending)* | Character | Currently empty (`0` items); avatar fallback stays in `WebCharInventory` |
| `_AccountJID` (`Gold`) | **Inventory & Economy** (`sistem_banka-depo.js`) | Exchange, Admin | **Live Tx (Ph16)** `dbAltinTransferTx` (`WHERE Gold >= @m`) |
| `_CharQuest` | **Quest** (`sistem_gorev.js`) | Admin | Needs `sql.Transaction` on quest claim reward |

### `SRO_WEB_GAME` (`42` Existing Tables `[VERIFIED]`)
| Table(s) (Live Rows) | Write Owner | Readers | Notes / Tx Status |
|---|---|---|---|
| `WebAuth` (1), `WebSession` (33), `WebSecurity` (1), `WebSecurityQuestion` (6), `WebLoginLog` (77), `WebSocialLink` (0), `WebReferral` (12) | **Auth** | Permission, Admin | `WebSocialLink` = OAuth links (NOT friends!) |
| `WebWallet` (1), `WebPremium` (12) | **Inventory & Economy** | Auto Events, Mall, Admin | Atomic `WHERE (jadeUnits - jadeLockedUnits) >= @u` + compensating refund + immediate `envanterKaydet` on `mall.buy` |
| `WebCharInventory` (6), `WebCharInventoryEk` (17) | **Inventory & Economy** (`kalicilik.js`) | Admin | `10s` periodic debounce; immediate on `mall.buy` & logout |
| `WebBank` (7), `WebBankInfo` (0) | **Inventory & Economy** (`banka-depo`) | Admin | Needs tx wrapping item move alongside gold tx |
| `WebCharZone` (2), `WebCharUi` (2), `WebCharSettings` (0), `WebCharMarks` (1), `WebCharStyle` (16) | **Character State** | World, Admin | Last-write-wins safe per char |
| `WebCharPet` (1), `WebCharGrowthPet` (1) | **Pets & Loot Filter** | Character | Non-atomic async saves today → wrap critical summon/revive |
| `WebCharCarrier` (0), `WebCharProfession` (0) | **Job / Profession** | Admin | Backend-only today (`0` Godot callers) |
| `WebFriends` (0), `WebBlocks` (0) | **Guild & Union (Social)** | Chat, Party | Additive Ph16 tables; `MERGE` upsert |
| `WebPartyMatch` (2), `WebPartyMatchApplication` (0) | **Guild & Union (Social)** | Party | Startup cleans stale listings |
| `WebGuild` (1), `WebGuildMember` (1), `WebGuildApplication` (0), `WebGuildChest` (0), `WebGuildLog` (2), `WebGuildPenalty` (0) | **Guild & Union** | Ranking, Admin | Wrap guild bank gold/item ops in single `sql.Transaction` |
| `WebAuction` (0), `WebAuctionBid` (0) | **Market** (`kucuk-sistemler`) | Admin | Legacy auction; unify carefully before Market v2 |
| `WebExchangeOrder` (0), `WebExchangeTrade` (0), `WebStake` (0) | **Trade & Exchange** (`borsa`) | Admin | **Audit finding:** `0` live rows; RAM escrow must move to persistent `lockedGold` / `lockedJade` before real usage! |
| `WebUniqueKill` (0), `WebAchievement` (0) | **Unique / Ranking** | Ranking | Populate on unique kills |
| `WebGmLog` (0), `WebBugReport` (0), `WebFeatureRequest` (0) | **GM & Administration** | Admin | Append-only audit log for sensitive GM mutations |

---

## 2. Planned Additive Tables (Future Milestones — NOT Created Yet)

| Table | Owner | Key Columns / Constraints | Idempotency & Locking |
|---|---|---|---|
| `dbo.WebSchemaVersion` | **Infrastructure** | `(Version INT PK, Name NVARCHAR(128), AppliedAt DATETIME, Sha256 CHAR(64))` | Prevents double-running migrations |
| `dbo.WebCharChest` | **Chest Rewards** | `(Id BIGINT IDENTITY PK, CharID INT, SourceKey NVARCHAR(64) UNIQUE, ItemJson NVARCHAR(MAX), ClaimedAt DATETIME NULL, CreatedAt DATETIME)` | `UNIQUE(SourceKey)` stops duplicate grants; claim uses `UPDLOCK, ROWLOCK` + bag insert tx |
| `dbo.WebDailyLogin` | **Daily Login** | `(CharID INT PK, LastClaimUtcDate DATE, Streak INT, UpdatedAt DATETIME)` | Unique `(CharID, LastClaimUtcDate)` claim guard; delegates item grant to `WebCharChest` |
| `dbo.WebMarketListing` | **Market** | `(ListingID BIGINT IDENTITY PK, SellerCharID INT, ItemJson NVARCHAR(MAX), Price BIGINT, Currency NVARCHAR(8), Status NVARCHAR(16), ExpiresAt DATETIME, RowVer ROWVERSION)` | `RowVer` optimistic concurrency + `UPDLOCK` buy tx prevents double-buy |
| `dbo.WebMarketBox` | **Market** | `(BoxID BIGINT IDENTITY PK, CharID INT, ItemJson NVARCHAR(MAX) NULL, Gold BIGINT, SilkUnits BIGINT, ClaimedAt DATETIME NULL)` | Atomic claim tx |
| `dbo.WebUniqueDps` | **Unique DPS & History** | `(KillID BIGINT, CharID INT, Damage BIGINT, Pct FLOAT, PK(KillID, CharID))` | Written once at unique death |
| `dbo.WebEventLog` | **Auto Events / Arena** | `(EventID BIGINT IDENTITY PK, Type NVARCHAR(32), WinnerCharID INT NULL, RewardKey NVARCHAR(64) UNIQUE, MetaJson NVARCHAR(MAX), CreatedAt DATETIME)` | `UNIQUE(RewardKey)` blocks double reward payout |
| `dbo.WebCharJob` / `dbo.WebCaravan` | **Job & Caravan** | Role/XP/level + active caravan escrow `(OwnerCharID, GoodsJson, Status)` | Atomic tx on buy/deliver/loot |
| `dbo.WebCharTitle` | **Custom Titles** | `(CharID INT, TitleId NVARCHAR(32), IsActive BIT, PK(CharID, TitleId))` | Single active enforced in tx |
| `dbo.WebEconomyAudit` | **Infrastructure** | Append-only `(AuditID BIGINT IDENTITY, Kind, ActorCharID, TargetCharID, DeltaGold, DeltaSilk, ItemRef, RefKey, CreatedAt)` | Immutable ledger for every Gold/Silk/Chest/Market/Wager/Job mutation |

---

## 3. Sensitive Operations Checklist (Mandatory Rules)

- **Gold & Silk:** `BIGINT` (`<= 999,999,999,999` gold cap), explicit `sql.Transaction`, `WHERE balance >= @amt`, write to `WebEconomyAudit`.
- **Inventory & Chest:** Serialize per-`CharID` + commit item transfer & source mark (`ClaimedAt = GETDATE()`) in ONE transaction.
- **Market / Exchange / PvP Wagers:** **No RAM-only escrow** for persistent value. Lock funds/items in SQL on listing/offer; expire/refund idempotently via `RefKey`.
- **Stall / P2P Trade:** Per-session mutex + re-check both parties alive, same zone, not busy, and under gold cap immediately before committing swap.
- **Migration & Rollback:** Additive-only (`IF OBJECT_ID IS NULL` / `ADD COLUMN NULL`); pre-migration JSON/SQL export + SHA-256 + documented rollback script.
