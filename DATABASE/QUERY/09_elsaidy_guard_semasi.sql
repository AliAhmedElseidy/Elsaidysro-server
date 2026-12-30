/* ============================================================================
 * 09_elsaidy_guard_semasi.sql — ELSAIDY GUARD Additive Audit Schema (Phase B)
 * ----------------------------------------------------------------------------
 * Target DB : SRO_WEB_GAME ONLY (NEVER modifies SRO_VT_ACCOUNT / SRO_VT_SHARD).
 * Optional  : Application works fully with JSONL + memory fallback when tables
 *             are absent or SQL is disabled.
 * Safety    : Strictly additive (IF OBJECT_ID IS NULL CREATE TABLE).
 * ============================================================================ */

IF OBJECT_ID('dbo.WebSecurityEvent', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.WebSecurityEvent (
        EventID         BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        CorrelationId   VARCHAR(32)          NOT NULL,
        Severity        VARCHAR(16)          NOT NULL,
        Category        VARCHAR(48)          NOT NULL,
        Module          VARCHAR(48)          NOT NULL,
        Mode            VARCHAR(16)          NOT NULL,
        Action          VARCHAR(24)          NOT NULL,
        WouldAction     VARCHAR(24)          NOT NULL,
        AccountJID      INT                  NULL,
        CharID          INT                  NULL,
        SessionId       VARCHAR(64)          NULL,
        IpHash          VARCHAR(32)          NULL,
        MessageType     VARCHAR(64)          NULL,
        RiskScore       FLOAT                NOT NULL DEFAULT (0),
        DetailJson      NVARCHAR(MAX)        NULL,
        FalsePositive   BIT                  NOT NULL DEFAULT (0),
        CreatedAt       DATETIME2(3)         NOT NULL DEFAULT (SYSUTCDATETIME())
    );

    CREATE INDEX IX_WebSecurityEvent_CreatedAt
        ON dbo.WebSecurityEvent (CreatedAt DESC);

    CREATE INDEX IX_WebSecurityEvent_CharId
        ON dbo.WebSecurityEvent (CharID, CreatedAt DESC)
        WHERE CharID IS NOT NULL;

    CREATE INDEX IX_WebSecurityEvent_Severity
        ON dbo.WebSecurityEvent (Severity, CreatedAt DESC);
END;
GO

IF OBJECT_ID('dbo.WebSecuritySanction', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.WebSecuritySanction (
        SanctionId      VARCHAR(32)          NOT NULL PRIMARY KEY,
        AccountJID      INT                  NULL,
        CharID          INT                  NULL,
        Status          VARCHAR(24)          NOT NULL,
        Kind            VARCHAR(32)          NOT NULL,
        Severity        VARCHAR(16)          NOT NULL,
        RiskScore       FLOAT                NOT NULL DEFAULT (0),
        EvidenceJson    NVARCHAR(MAX)        NULL,
        Reason          NVARCHAR(400)        NOT NULL,
        CreatedBy       VARCHAR(64)          NOT NULL,
        ReviewedByJID   INT                  NULL,
        ReviewReason    NVARCHAR(400)        NULL,
        CreatedAt       DATETIME2(3)         NOT NULL DEFAULT (SYSUTCDATETIME()),
        ExpiresAt       DATETIME2(3)         NULL,
        ReviewedAt      DATETIME2(3)         NULL,
        ReversedAt      DATETIME2(3)         NULL
    );

    CREATE INDEX IX_WebSecuritySanction_Status
        ON dbo.WebSecuritySanction (Status, CreatedAt DESC);

    CREATE INDEX IX_WebSecuritySanction_AccountJID
        ON dbo.WebSecuritySanction (AccountJID, CreatedAt DESC)
        WHERE AccountJID IS NOT NULL;
END;
GO
