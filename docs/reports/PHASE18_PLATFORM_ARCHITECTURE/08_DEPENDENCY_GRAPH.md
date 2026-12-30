# Phase 18 — 08. Module Dependency Graph

**Date:** 2026-12-30  
**Rule:** Strict DAG — **zero** circular dependencies. Cross-domain notifications flow upward/sideways exclusively through the in-process **Event Bus**.

```mermaid
flowchart TD
    subgraph L0["Layer 0 — Infrastructure"]
        CFG["Config"]
        LOG["Logger"]
        DB["SQL Repos & Tx"]
        MIG["Migrations"]
        MON["Health & Metrics"]
    end

    subgraph L1["Layer 1 — Core Runtime"]
        BUS["Event Bus"]
        SCHED["Scheduler"]
        SEC["Security Guard"]
        AUTH["Authentication"]
        PERM["Permissions"]
        SESS["Session Manager"]
        PG["Protocol Gateway"]
    end

    subgraph L2["Layer 2 — Core Domain"]
        CHAR["Character State"]
        WORLD["World & Movement"]
        INV["Inventory & Economy"]
        COMBAT["Combat Engine"]
    end

    subgraph L3["Layer 3 — Feature Modules"]
        CHEST["Chest Rewards"]
        DAILY["Daily Login"]
        AUTOEV["Auto Text Events"]
        UNQ["Unique System"]
        UDPS["Unique DPS & History"]
        PVP["PvP"]
        ARENA["Arena & CTF"]
        STALL["Stall"]
        TRADE["Trade & Exchange"]
        MKT["Market v2"]
        JOB["Job & Caravan"]
        GUILD["Guild / Union / Party"]
        PETS["Pets & Loot Filter"]
        RANK["Ranking"]
        TITLE["Custom Titles"]
        GM["GM & Admin"]
    end

    CFG --> DB & PG & SEC
    LOG --> DB & BUS & SCHED & PG
    MIG --> DB
    DB --> AUTH & CHAR & INV & GM
    BUS --> MON & UDPS & AUTOEV & RANK
    SCHED --> AUTOEV & UNQ & ARENA & MKT
    SEC --> PG & WORLD & INV & STALL & TRADE
    AUTH --> SESS & PERM
    SESS --> PG & CHAR & WORLD
    PERM --> GM
    CHAR --> COMBAT & INV & GUILD & TITLE
    WORLD --> COMBAT & UNQ & ARENA & JOB & STALL
    INV --> STALL & TRADE & MKT & CHEST & PETS & JOB & AUTOEV
    COMBAT --> UNQ & UDPS & PVP & ARENA & PETS
    CHEST --> DAILY & ARENA & AUTOEV
    UNQ --> UDPS & RANK
    PVP --> ARENA & JOB
    GUILD --> ARENA & RANK
```

### Key Ordering Constraints (`[VERIFIED]` / `[DESIGN]`)
1. **`Chest Rewards` BEFORE `Daily Login`, `Auto Events`, and `Arena/CTF`:** Single idempotent reward delivery inbox avoids duplicating bag-full / rollback logic across 4 modules.
2. **`Security Guard` BEFORE `Market v2`, `Job/Caravan`, and `Arena/CTF`:** Flood caps, cooldowns, speed checks, and anti-dupe locks must wrap every economy/event flow before launch.
3. **`Unique System` BEFORE `Unique DPS & History`:** DPS listens to `Combat` hits filtered by `Unique System` active entity IDs.
4. **`PvP` + `World` + `Inventory` BEFORE `Job & Caravan`:** Caravan mode intersects PK states, safe-zone rules, and cargo escrow.
5. **Legacy `yerinde-dirilis` vs `dirilis-unique` ordering `[VERIFIED]`:** Until migrated to declarative `protocol.on()`, `yerinde-dirilis` MUST remain ahead of `dirilis-unique` in `SISTEM_ADLARI` (`offerId >= 900000000` claim rule).
6. **P2P `trade.*` vs Caravan `trade.*` disambiguation:** Both share the `trade.` prefix in Godot `v8` — `trade.{buy,deliver,pick,sell,shop,transport,walk}` must route to `job_caravan` while `trade.{request,respond,offerItem,retract,setGold,approve,unapprove,confirm,cancel}` stays in `trade_exchange`.
