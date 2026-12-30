/* ============================================================================
 * 10_opensro_parity_semasi.sql — OpenSRO 1:1 Parity Additive Tables
 * ----------------------------------------------------------------------------
 * Target DB : SRO_WEB_GAME ONLY (NEVER modifies SRO_VT_ACCOUNT / SRO_VT_SHARD).
 * Optional  : Both sistem_opensro_parity.js and sistem_market.js fall back
 *             cleanly to in-memory storage when SQL is unavailable.
 * Safety    : Strictly additive (IF OBJECT_ID IS NULL CREATE TABLE).
 * ============================================================================ */

IF OBJECT_ID('dbo.WebCharLoadout', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.WebCharLoadout (
        CharID      INT            NOT NULL PRIMARY KEY,
        CfgJson     NVARCHAR(MAX)  NOT NULL,
        UpdatedAt   DATETIME2(3)   NOT NULL DEFAULT (SYSUTCDATETIME())
    );
END;
GO

IF OBJECT_ID('dbo.WebCharChest', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.WebCharChest (
        ChestID     BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        CharID      INT                  NOT NULL,
        ItemId      VARCHAR(80)          NOT NULL,
        Qty         INT                  NOT NULL DEFAULT (1),
        Plus        TINYINT              NOT NULL DEFAULT (0),
        StackJson   NVARCHAR(MAX)        NOT NULL,
        Source      NVARCHAR(80)         NOT NULL DEFAULT ('reward'),
        SentAt      DATETIME2(3)         NOT NULL DEFAULT (SYSUTCDATETIME()),
        ClaimedAt   DATETIME2(3)         NULL
    );

    CREATE INDEX IX_WebCharChest_CharOpen
        ON dbo.WebCharChest (CharID, SentAt DESC)
        WHERE ClaimedAt IS NULL;
END;
GO

IF OBJECT_ID('dbo.WebMarketListing', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.WebMarketListing (
        ListingID    VARCHAR(32)    NOT NULL PRIMARY KEY,
        SellerJID    INT            NOT NULL,
        SellerCharID INT            NOT NULL,
        SellerName   NVARCHAR(32)   NOT NULL,
        Currency     VARCHAR(8)     NOT NULL,
        Price        BIGINT         NOT NULL,
        ItemId       VARCHAR(80)    NOT NULL,
        Qty          INT            NOT NULL,
        Plus         TINYINT        NOT NULL DEFAULT (0),
        StackJson    NVARCHAR(MAX)  NOT NULL,
        Status       VARCHAR(16)    NOT NULL DEFAULT ('active'),
        CreatedAt    DATETIME2(3)   NOT NULL DEFAULT (SYSUTCDATETIME()),
        ExpiresAt    DATETIME2(3)   NOT NULL,
        ClosedAt     DATETIME2(3)   NULL
    );

    CREATE INDEX IX_WebMarketListing_Active
        ON dbo.WebMarketListing (Status, Currency, CreatedAt DESC)
        WHERE Status = 'active';

    CREATE INDEX IX_WebMarketListing_Seller
        ON dbo.WebMarketListing (SellerCharID, Status);
END;
GO

IF OBJECT_ID('dbo.WebMarketBox', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.WebMarketBox (
        BoxID       VARCHAR(32)    NOT NULL PRIMARY KEY,
        OwnerJID    INT            NOT NULL,
        OwnerCharID INT            NOT NULL,
        Kind        VARCHAR(16)    NOT NULL,
        Currency    VARCHAR(8)     NULL,
        Amount      BIGINT         NOT NULL DEFAULT (0),
        StackJson   NVARCHAR(MAX)  NULL,
        Reason      NVARCHAR(80)   NOT NULL,
        ReadyAt     DATETIME2(3)   NOT NULL DEFAULT (SYSUTCDATETIME()),
        ClaimedAt   DATETIME2(3)   NULL,
        CreatedAt   DATETIME2(3)   NOT NULL DEFAULT (SYSUTCDATETIME())
    );

    CREATE INDEX IX_WebMarketBox_OwnerOpen
        ON dbo.WebMarketBox (OwnerCharID, CreatedAt DESC)
        WHERE ClaimedAt IS NULL;
END;
GO
