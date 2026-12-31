-- Phase 41: Safe Rollback Script for Job Goods Delivery Tables
-- Preserves dbo.WebCharJob (pre-existing table). Drops ONLY tables created in Phase 41.

IF OBJECT_ID('dbo.WebJobCaravanDeposit', 'U') IS NOT NULL DROP TABLE dbo.WebJobCaravanDeposit;
IF OBJECT_ID('dbo.WebJobSettlement', 'U') IS NOT NULL DROP TABLE dbo.WebJobSettlement;
IF OBJECT_ID('dbo.WebJobDrop', 'U') IS NOT NULL DROP TABLE dbo.WebJobDrop;
IF OBJECT_ID('dbo.WebJobCargo', 'U') IS NOT NULL DROP TABLE dbo.WebJobCargo;
IF OBJECT_ID('dbo.WebJobTransport', 'U') IS NOT NULL DROP TABLE dbo.WebJobTransport;
