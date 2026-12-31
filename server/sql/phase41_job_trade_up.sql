-- Phase 41: Job Goods Delivery Production Tables (Idempotent, Non-Destructive)
-- Target database: SRO_WEB_GAME
-- Does NOT modify existing player/account/shard tables or WebCharJob rows.

IF OBJECT_ID('dbo.WebCharJob', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.WebCharJob (
    CharID INT NOT NULL PRIMARY KEY,
    JobKind VARCHAR(16) NOT NULL,
    JobAlias VARCHAR(32) NOT NULL,
    JobLevel INT NOT NULL DEFAULT 1,
    JobXP BIGINT NOT NULL DEFAULT 0,
    RegisteredAt BIGINT NOT NULL,
    CanLeaveAt BIGINT NOT NULL
  );
END;

IF OBJECT_ID('dbo.WebJobTransport', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.WebJobTransport (
    CharID INT NOT NULL PRIMARY KEY,
    TransportId BIGINT NOT NULL,
    Code VARCHAR(64) NOT NULL DEFAULT 'COS_T_WHITEELEPHANT_20',
    Name VARCHAR(64) NOT NULL DEFAULT 'White Elephant',
    MaxSlots INT NOT NULL DEFAULT 5,
    HP INT NOT NULL DEFAULT 5000,
    MaxHP INT NOT NULL DEFAULT 5000,
    Summoned BIT NOT NULL DEFAULT 0,
    Mounted BIT NOT NULL DEFAULT 0,
    Route VARCHAR(32) NULL,
    DestNpc VARCHAR(48) NULL,
    WalkPhase VARCHAR(16) NOT NULL DEFAULT '',
    WalkProgress FLOAT NOT NULL DEFAULT 0,
    UpdatedAt BIGINT NOT NULL
  );
END;

IF OBJECT_ID('dbo.WebJobCargo', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.WebJobCargo (
    CargoID BIGINT IDENTITY(1,1) PRIMARY KEY,
    CharID INT NOT NULL,
    OwnerCharID INT NOT NULL,
    OwnerName VARCHAR(64) NULL,
    OriginTown VARCHAR(24) NOT NULL,
    GoodID VARCHAR(48) NOT NULL,
    Qty INT NOT NULL CHECK (Qty > 0),
    UnitBuyPrice BIGINT NOT NULL CHECK (UnitBuyPrice >= 0),
    IsStolen BIT NOT NULL DEFAULT 0,
    Status VARCHAR(16) NOT NULL DEFAULT 'CARRIED',
    DropID VARCHAR(48) NULL,
    CreatedAt BIGINT NOT NULL,
    UpdatedAt BIGINT NOT NULL
  );
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_WebJobCargo_CharStatus' AND object_id = OBJECT_ID('dbo.WebJobCargo'))
  CREATE INDEX IX_WebJobCargo_CharStatus ON dbo.WebJobCargo (CharID, Status);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_WebJobCargo_DropStatus' AND object_id = OBJECT_ID('dbo.WebJobCargo'))
  CREATE INDEX IX_WebJobCargo_DropStatus ON dbo.WebJobCargo (DropID, Status);

IF OBJECT_ID('dbo.WebJobDrop', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.WebJobDrop (
    DropID VARCHAR(48) PRIMARY KEY,
    OwnerCharID INT NOT NULL,
    OwnerName VARCHAR(64) NULL,
    ZoneID VARCHAR(64) NOT NULL,
    PosX FLOAT NOT NULL,
    PosZ FLOAT NOT NULL,
    OwnerOnlyUntil BIGINT NOT NULL DEFAULT 0,
    ExpiresAt BIGINT NOT NULL,
    Status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    PickedByCharID INT NULL,
    CreatedAt BIGINT NOT NULL,
    UpdatedAt BIGINT NOT NULL
  );
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_WebJobDrop_ZoneStatus' AND object_id = OBJECT_ID('dbo.WebJobDrop'))
  CREATE INDEX IX_WebJobDrop_ZoneStatus ON dbo.WebJobDrop (ZoneID, Status, ExpiresAt);

IF OBJECT_ID('dbo.WebJobSettlement', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.WebJobSettlement (
    SettlementID BIGINT IDENTITY(1,1) PRIMARY KEY,
    IdempotencyKey VARCHAR(128) NOT NULL,
    Kind VARCHAR(24) NOT NULL,
    CharID INT NOT NULL,
    CounterpartyCharID INT NULL,
    CargoRef VARCHAR(256) NULL,
    GoldDelta BIGINT NOT NULL,
    Profit BIGINT NOT NULL DEFAULT 0,
    JobXP BIGINT NOT NULL DEFAULT 0,
    CreatedAt BIGINT NOT NULL,
    CONSTRAINT UQ_WebJobSettlement_IdemKey UNIQUE (IdempotencyKey)
  );
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_WebJobSettlement_Char' AND object_id = OBJECT_ID('dbo.WebJobSettlement'))
  CREATE INDEX IX_WebJobSettlement_Char ON dbo.WebJobSettlement (CharID, CreatedAt DESC);

IF OBJECT_ID('dbo.WebJobCaravanDeposit', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.WebJobCaravanDeposit (
    Epoch BIGINT NOT NULL,
    CharID INT NOT NULL,
    Gold BIGINT NOT NULL CHECK (Gold > 0),
    UpdatedAt BIGINT NOT NULL,
    CONSTRAINT PK_WebJobCaravanDeposit PRIMARY KEY (Epoch, CharID)
  );
END;
