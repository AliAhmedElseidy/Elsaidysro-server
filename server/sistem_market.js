/**
 * sistem_market.js — Escrow Flea Market / Auction System (Gold & Silk)
 *
 * Clean-room Node.js implementation matching:
 *   - Godot client contract: scripts/ui/market_window.gd (PROTO=10)
 *   - Behavioral model: escrow listing, 5% tax, 48h TTL, cancel hold window,
 *     anti-self-buy, bait-and-switch price/currency check, atomic purchase mutex,
 *     claimable Market Box delivery.
 *
 * Additive SRO_WEB_GAME tables (dbo.WebMarketListing, dbo.WebMarketBox) with full
 * in-memory fallback when SQL is absent.
 */
import crypto from 'node:crypto';

export const MARKET_TAX_PCT = 5;
export const MARKET_LIST_HOURS = 48;
export const MARKET_CANCEL_HOLD_MIN = 10;
export const MARKET_MAX_LISTINGS = 10;
export const MARKET_PAGE_SIZE = 12;
export const GOLD_CAP = 999_999_999_999;

const ISLENEN = new Set([
  'market.list', 'market.mine', 'market.box', 'market.balance',
  'market.sell', 'market.buy', 'market.cancel', 'market.claim',
]);

function newId(prefix) {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

export function kur(ctx) {
  let { web, sql } = ctx;
  const {
    frame, log, envanterPayload, envanterKaydet,
    ITEMSTATS, now: nowFn = () => Date.now(),
  } = ctx;

  const memListings = new Map(); // id -> listing
  const memBox = new Map();      // boxId -> boxRow
  const memSilk = new Map();     // JID -> number (used only when SQL absent)
  const listingLocks = new Set(); // id currently being bought/cancelled
  const claimLocks = new Set();   // boxId currently being claimed
  let schemaReady = false;

  function webBagla(w, s) { web = w; sql = s; schemaReady = false; }

  async function semayiKur() {
    if (schemaReady) return true;
    if (!web || !sql) return false;
    try {
      await web.request().query(`
        IF OBJECT_ID('dbo.WebMarketListing', 'U') IS NULL
          CREATE TABLE dbo.WebMarketListing (
            ListingID VARCHAR(32) NOT NULL PRIMARY KEY,
            SellerJID INT NOT NULL,
            SellerCharID INT NOT NULL,
            SellerName NVARCHAR(32) NOT NULL,
            Currency VARCHAR(8) NOT NULL,
            Price BIGINT NOT NULL,
            ItemId VARCHAR(80) NOT NULL,
            Qty INT NOT NULL,
            Plus TINYINT NOT NULL DEFAULT (0),
            StackJson NVARCHAR(MAX) NOT NULL,
            Status VARCHAR(16) NOT NULL DEFAULT ('active'),
            CreatedAt DATETIME2(3) NOT NULL DEFAULT (SYSUTCDATETIME()),
            ExpiresAt DATETIME2(3) NOT NULL,
            ClosedAt DATETIME2(3) NULL
          );
        IF OBJECT_ID('dbo.WebMarketBox', 'U') IS NULL
          CREATE TABLE dbo.WebMarketBox (
            BoxID VARCHAR(32) NOT NULL PRIMARY KEY,
            OwnerJID INT NOT NULL,
            OwnerCharID INT NOT NULL,
            Kind VARCHAR(16) NOT NULL,
            Currency VARCHAR(8) NULL,
            Amount BIGINT NOT NULL DEFAULT (0),
            StackJson NVARCHAR(MAX) NULL,
            Reason NVARCHAR(80) NOT NULL,
            ReadyAt DATETIME2(3) NOT NULL DEFAULT (SYSUTCDATETIME()),
            ClaimedAt DATETIME2(3) NULL,
            CreatedAt DATETIME2(3) NOT NULL DEFAULT (SYSUTCDATETIME())
          );
      `);
      schemaReady = true;
      return true;
    } catch (e) {
      log?.('sistem_market sema hatasi:', String(e?.message ?? e).slice(0, 120));
      return false;
    }
  }

  function metaPayload() {
    return {
      open: true,
      taxPct: MARKET_TAX_PCT,
      listHours: MARKET_LIST_HOURS,
      cancelHoldMinutes: MARKET_CANCEL_HOLD_MIN,
      maxListings: MARKET_MAX_LISTINGS,
    };
  }

  async function readSilk(jid) {
    if (web && sql && Number.isInteger(jid) && jid > 0) {
      try {
        const r = await web.request().input('j', sql.Int, jid)
          .query('SELECT jadeUnits FROM dbo.WebWallet WHERE JID = @j');
        return Number(r.recordset?.[0]?.jadeUnits ?? 0);
      } catch (e) {
        log?.('market readSilk:', String(e?.message ?? e).slice(0, 80));
      }
    }
    return Number(memSilk.get(jid) ?? 0);
  }

  async function debitSilk(jid, amount) {
    if (amount <= 0) return false;
    if (web && sql && Number.isInteger(jid) && jid > 0) {
      const r = await web.request()
        .input('j', sql.Int, jid)
        .input('a', sql.BigInt, String(amount))
        .query(`
          UPDATE dbo.WebWallet
          SET jadeUnits = jadeUnits - @a, updatedAt = GETDATE()
          WHERE JID = @j AND jadeUnits >= @a;
          SELECT @@ROWCOUNT AS affected;
        `);
      return Number(r.recordset?.[0]?.affected ?? 0) === 1;
    }
    const cur = Number(memSilk.get(jid) ?? 0);
    if (cur < amount) return false;
    memSilk.set(jid, cur - amount);
    return true;
  }

  async function creditSilk(jid, amount) {
    if (amount <= 0) return;
    if (web && sql && Number.isInteger(jid) && jid > 0) {
      await web.request()
        .input('j', sql.Int, jid)
        .input('a', sql.BigInt, String(amount))
        .query('UPDATE dbo.WebWallet SET jadeUnits = jadeUnits + @a, updatedAt = GETDATE() WHERE JID = @j');
      return;
    }
    memSilk.set(jid, Number(memSilk.get(jid) ?? 0) + amount);
  }

  async function sendBalance(ws) {
    const jid = Number(ws.user?.JID ?? 0);
    const silk = await readSilk(jid);
    const gold = Math.max(0, Math.round(Number(ws.char?.gold ?? 0)));
    frame(ws, 'market.balance', { gold, silk });
    return { gold, silk };
  }

  function errMarket(ws, code, key, op = null) {
    frame(ws, 'err', { code, key });
    if (op) frame(ws, 'market.result', { ok: false, op, key });
  }

  function listingToClient(l) {
    return {
      id: l.id,
      item: l.stack,
      itemId: l.itemId,
      qty: l.qty,
      plus: l.plus,
      price: l.price,
      currency: l.currency,
      seller: l.sellerName,
      createdAt: l.createdAt,
      expiresAt: l.expiresAt,
      status: l.status,
    };
  }

  async function loadActiveListings() {
    const ts = nowFn();
    if (web && sql && (await semayiKur())) {
      try {
        const r = await web.request().query(`
          SELECT ListingID, SellerJID, SellerCharID, SellerName, Currency, Price,
                 ItemId, Qty, Plus, StackJson, Status, CreatedAt, ExpiresAt
          FROM dbo.WebMarketListing
          WHERE Status = 'active'
          ORDER BY CreatedAt DESC
        `);
        const rows = [];
        for (const x of (r.recordset ?? [])) {
          rows.push({
            id: x.ListingID,
            sellerJID: Number(x.SellerJID),
            sellerCharId: Number(x.SellerCharID),
            sellerName: x.SellerName,
            currency: x.Currency,
            price: Number(x.Price),
            itemId: x.ItemId,
            qty: Number(x.Qty),
            plus: Number(x.Plus ?? 0),
            stack: JSON.parse(x.StackJson),
            status: x.Status,
            createdAt: new Date(x.CreatedAt).getTime(),
            expiresAt: new Date(x.ExpiresAt).getTime(),
          });
        }
        return rows.filter((l) => l.expiresAt > ts);
      } catch (e) {
        log?.('market loadActiveListings:', String(e?.message ?? e).slice(0, 100));
      }
    }
    return [...memListings.values()].filter((l) => l.status === 'active' && l.expiresAt > ts);
  }

  async function loadBoxRows(charId) {
    const cid = Number(charId);
    if (web && sql && Number.isInteger(cid) && cid > 0 && (await semayiKur())) {
      try {
        const r = await web.request().input('c', sql.Int, cid).query(`
          SELECT BoxID, OwnerJID, OwnerCharID, Kind, Currency, Amount, StackJson, Reason, ReadyAt, CreatedAt
          FROM dbo.WebMarketBox
          WHERE OwnerCharID = @c AND ClaimedAt IS NULL
          ORDER BY CreatedAt DESC
        `);
        return (r.recordset ?? []).map((x) => ({
          id: x.BoxID,
          boxId: x.BoxID,
          ownerJID: Number(x.OwnerJID),
          ownerCharId: Number(x.OwnerCharID),
          kind: x.Kind,
          currency: x.Currency,
          amount: Number(x.Amount ?? 0),
          item: x.StackJson ? JSON.parse(x.StackJson) : null,
          reason: x.Reason,
          readyAt: new Date(x.ReadyAt).getTime(),
          createdAt: new Date(x.CreatedAt).getTime(),
        }));
      } catch (e) {
        log?.('market loadBoxRows:', String(e?.message ?? e).slice(0, 100));
      }
    }
    return [...memBox.values()].filter((b) => b.ownerCharId === cid && !b.claimedAt);
  }

  async function createBoxRow(row) {
    const b = {
      id: newId('bx'),
      boxId: null,
      ownerJID: Number(row.ownerJID),
      ownerCharId: Number(row.ownerCharId),
      kind: row.kind,
      currency: row.currency ?? null,
      amount: Math.max(0, Math.trunc(Number(row.amount ?? 0))),
      item: row.item ?? null,
      reason: String(row.reason ?? 'market').slice(0, 80),
      readyAt: row.readyAt ?? nowFn(),
      createdAt: nowFn(),
      claimedAt: null,
    };
    b.boxId = b.id;
    if (web && sql && (await semayiKur())) {
      await web.request()
        .input('id', sql.VarChar(32), b.id)
        .input('oj', sql.Int, b.ownerJID)
        .input('oc', sql.Int, b.ownerCharId)
        .input('k', sql.VarChar(16), b.kind)
        .input('cur', sql.VarChar(8), b.currency)
        .input('amt', sql.BigInt, String(b.amount))
        .input('sj', sql.NVarChar(sql.MAX), b.item ? JSON.stringify(b.item) : null)
        .input('rsn', sql.NVarChar(80), b.reason)
        .input('rdy', sql.DateTime2, new Date(b.readyAt))
        .query(`
          INSERT INTO dbo.WebMarketBox (BoxID, OwnerJID, OwnerCharID, Kind, Currency, Amount, StackJson, Reason, ReadyAt)
          VALUES (@id, @oj, @oc, @k, @cur, @amt, @sj, @rsn, @rdy)
        `);
    } else {
      memBox.set(b.id, b);
    }
    return b;
  }

  async function handleList(ws, d) {
    if (d?.meta) frame(ws, 'market.meta', metaPayload());
    const cur = String(d?.currency ?? 'gold').toLowerCase() === 'silk' ? 'silk' : 'gold';
    const nameQ = String(d?.name ?? '').trim().toLowerCase();
    const cat = String(d?.cat ?? '').trim().toLowerCase();
    const page = Math.max(0, Math.trunc(Number(d?.page) || 0));

    let rows = await loadActiveListings();
    rows = rows.filter((l) => l.currency === cur);
    if (nameQ) rows = rows.filter((l) => String(l.itemId).toLowerCase().includes(nameQ));
    if (cat && cat !== 'all') {
      rows = rows.filter((l) => {
        const def = ITEMSTATS?.get?.(l.itemId);
        if (!def) return true;
        if (cat === 'set') return def.type === 'armor';
        return String(def.type ?? '').toLowerCase() === cat;
      });
    }
    const sort = String(d?.sort ?? '');
    if (sort === 'price_asc') rows.sort((a, b) => a.price - b.price);
    else if (sort === 'price_desc') rows.sort((a, b) => b.price - a.price);
    else rows.sort((a, b) => b.createdAt - a.createdAt);

    const pages = Math.max(1, Math.ceil(rows.length / MARKET_PAGE_SIZE));
    const slice = rows.slice(page * MARKET_PAGE_SIZE, (page + 1) * MARKET_PAGE_SIZE);
    frame(ws, 'market.list', {
      rows: slice.map(listingToClient),
      page: Math.min(page, pages - 1),
      pages,
      closed: false,
      serverTime: nowFn(),
    });
  }

  async function handleMine(ws) {
    const cid = Number(ws.char.id);
    const rows = (await loadActiveListings()).filter((l) => l.sellerCharId === cid);
    frame(ws, 'market.mine', { rows: rows.map(listingToClient), max: MARKET_MAX_LISTINGS, serverTime: nowFn() });
  }

  async function handleBox(ws) {
    const rows = await loadBoxRows(ws.char.id);
    frame(ws, 'market.box', { rows, serverTime: nowFn() });
  }

  async function handleSell(ws, d) {
    if (ws.char?.dead) return errMarket(ws, 'ERR_DEAD', 'err.market.dead', 'sell');
    if (ws.tezgahAcik || ws.ticaretAktif) return errMarket(ws, 'ERR_BUSY', 'err.market.busy', 'sell');
    const slot = Number(d?.bagSlot);
    const price = Number(d?.price);
    const currency = String(d?.currency ?? 'gold').toLowerCase();
    if (currency !== 'gold' && currency !== 'silk') return errMarket(ws, 'ERR_VALIDATION', 'err.market.currency', 'sell');
    if (!Number.isInteger(slot) || !Array.isArray(ws.char.bag) || slot < 0 || slot >= ws.char.bag.length) {
      return errMarket(ws, 'ERR_VALIDATION', 'err.market.slot', 'sell');
    }
    if (!Number.isInteger(price) || price < 1 || price > GOLD_CAP) {
      return errMarket(ws, 'ERR_VALIDATION', 'err.market.price', 'sell');
    }
    const stack = ws.char.bag[slot];
    if (!stack?.itemId) return errMarket(ws, 'ERR_NOT_FOUND', 'err.market.empty_slot', 'sell');

    const cid = Number(ws.char.id);
    const mine = (await loadActiveListings()).filter((l) => l.sellerCharId === cid);
    if (mine.length >= MARKET_MAX_LISTINGS) {
      return errMarket(ws, 'ERR_BUSY', 'err.market.max_listings', 'sell');
    }

    const ts = nowFn();
    const listing = {
      id: newId('mk'),
      sellerJID: Number(ws.user?.JID ?? 0),
      sellerCharId: cid,
      sellerName: String(ws.char.name ?? 'Player').slice(0, 32),
      currency,
      price,
      itemId: String(stack.itemId),
      qty: Math.max(1, Math.trunc(Number(stack.qty ?? 1))),
      plus: Math.max(0, Math.trunc(Number(stack.plus ?? 0))),
      stack: JSON.parse(JSON.stringify(stack)),
      status: 'active',
      createdAt: ts,
      expiresAt: ts + MARKET_LIST_HOURS * 3_600_000,
    };

    // Persist listing BEFORE removing from bag so a DB error can never delete the item.
    if (web && sql && (await semayiKur())) {
      await web.request()
        .input('id', sql.VarChar(32), listing.id)
        .input('sj', sql.Int, listing.sellerJID)
        .input('sc', sql.Int, listing.sellerCharId)
        .input('sn', sql.NVarChar(32), listing.sellerName)
        .input('cur', sql.VarChar(8), listing.currency)
        .input('p', sql.BigInt, String(listing.price))
        .input('iid', sql.VarChar(80), listing.itemId)
        .input('q', sql.Int, listing.qty)
        .input('pl', sql.TinyInt, listing.plus)
        .input('stj', sql.NVarChar(sql.MAX), JSON.stringify(listing.stack))
        .input('exp', sql.DateTime2, new Date(listing.expiresAt))
        .query(`
          INSERT INTO dbo.WebMarketListing (
            ListingID, SellerJID, SellerCharID, SellerName, Currency, Price,
            ItemId, Qty, Plus, StackJson, Status, ExpiresAt
          ) VALUES (
            @id, @sj, @sc, @sn, @cur, @p, @iid, @q, @pl, @stj, 'active', @exp
          )
        `);
    } else {
      memListings.set(listing.id, listing);
    }
    ws.char.bag[slot] = null;

    if (typeof envanterPayload === 'function') frame(ws, 'inv.update', envanterPayload(ws.char));
    envanterKaydet?.(ws.char);
    frame(ws, 'market.result', { ok: true, op: 'sell', id: listing.id, key: 'sys.market.listed' });
  }

  async function handleBuy(ws, d) {
    if (ws.char?.dead) return errMarket(ws, 'ERR_DEAD', 'err.market.dead', 'buy');
    if (ws.tezgahAcik || ws.ticaretAktif) return errMarket(ws, 'ERR_BUSY', 'err.market.busy', 'buy');
    const id = String(d?.id ?? '').trim();
    const expectPrice = Number(d?.price);
    const expectCur = String(d?.currency ?? '').toLowerCase();
    if (!id || listingLocks.has(id)) return errMarket(ws, 'ERR_BUSY', 'err.market.busy', 'buy');

    listingLocks.add(id);
    try {
      const listing = (await loadActiveListings()).find((l) => l.id === id);
      if (!listing) return errMarket(ws, 'ERR_NOT_FOUND', 'err.market.not_found', 'buy');
      if (listing.sellerCharId === Number(ws.char.id) || (listing.sellerJID > 0 && listing.sellerJID === Number(ws.user?.JID ?? -1))) {
        return errMarket(ws, 'ERR_VALIDATION', 'err.market.self_buy', 'buy');
      }
      if (expectPrice !== listing.price || expectCur !== listing.currency) {
        return errMarket(ws, 'ERR_VALIDATION', 'err.market.price_changed', 'buy');
      }

      const tax = Math.floor((listing.price * MARKET_TAX_PCT) / 100);
      const payout = Math.max(0, listing.price - tax);
      const buyerJID = Number(ws.user?.JID ?? 0);
      const buyerCharId = Number(ws.char.id);
      const buyerBoxId = newId('bx');
      const sellerBoxId = newId('bx');
      const ts = nowFn();

      if (listing.currency === 'gold') {
        const curGold = Math.round(Number(ws.char.gold ?? 0));
        if (curGold < listing.price) return errMarket(ws, 'ERR_NO_GOLD', 'err.market.no_gold', 'buy');
      }

      if (web && sql && (await semayiKur())) {
        // SINGLE ATOMIC SQL TRANSACTION: Silk debit + listing close + buyer box + seller payout box
        const tx = new sql.Transaction(web);
        await tx.begin();
        try {
          if (listing.currency === 'silk') {
            const deb = await new sql.Request(tx)
              .input('j', sql.Int, buyerJID)
              .input('a', sql.BigInt, String(listing.price))
              .query(`
                UPDATE dbo.WebWallet
                SET jadeUnits = jadeUnits - @a, updatedAt = GETDATE()
                WHERE JID = @j AND jadeUnits >= @a;
                SELECT @@ROWCOUNT AS affected;
              `);
            if (Number(deb.recordset?.[0]?.affected ?? 0) !== 1) {
              await tx.rollback();
              return errMarket(ws, 'ERR_NO_JADE', 'err.market.no_silk', 'buy');
            }
          }
          const cls = await new sql.Request(tx)
            .input('id', sql.VarChar(32), id)
            .query(`
              UPDATE dbo.WebMarketListing
              SET Status = 'sold', ClosedAt = SYSUTCDATETIME()
              WHERE ListingID = @id AND Status = 'active';
              SELECT @@ROWCOUNT AS affected;
            `);
          if (Number(cls.recordset?.[0]?.affected ?? 0) !== 1) {
            await tx.rollback();
            return errMarket(ws, 'ERR_NOT_FOUND', 'err.market.not_found', 'buy');
          }
          await new sql.Request(tx)
            .input('id', sql.VarChar(32), buyerBoxId)
            .input('oj', sql.Int, buyerJID).input('oc', sql.Int, buyerCharId)
            .input('k', sql.VarChar(16), 'item').input('cur', sql.VarChar(8), null)
            .input('amt', sql.BigInt, '0').input('sj', sql.NVarChar(sql.MAX), JSON.stringify(listing.stack))
            .input('rsn', sql.NVarChar(80), 'purchased').input('rdy', sql.DateTime2, new Date(ts))
            .query(`
              INSERT INTO dbo.WebMarketBox (BoxID, OwnerJID, OwnerCharID, Kind, Currency, Amount, StackJson, Reason, ReadyAt)
              VALUES (@id, @oj, @oc, @k, @cur, @amt, @sj, @rsn, @rdy)
            `);
          await new sql.Request(tx)
            .input('id', sql.VarChar(32), sellerBoxId)
            .input('oj', sql.Int, listing.sellerJID).input('oc', sql.Int, listing.sellerCharId)
            .input('k', sql.VarChar(16), 'currency').input('cur', sql.VarChar(8), listing.currency)
            .input('amt', sql.BigInt, String(payout)).input('sj', sql.NVarChar(sql.MAX), null)
            .input('rsn', sql.NVarChar(80), 'sale_proceeds').input('rdy', sql.DateTime2, new Date(ts))
            .query(`
              INSERT INTO dbo.WebMarketBox (BoxID, OwnerJID, OwnerCharID, Kind, Currency, Amount, StackJson, Reason, ReadyAt)
              VALUES (@id, @oj, @oc, @k, @cur, @amt, @sj, @rsn, @rdy)
            `);
          await tx.commit();
        } catch (e) {
          try { await tx.rollback(); } catch { /* ignore */ }
          throw e;
        }
        if (listing.currency === 'gold') ws.char.gold = Math.round(Number(ws.char.gold ?? 0)) - listing.price;
      } else {
        if (listing.currency === 'gold') {
          ws.char.gold = Math.round(Number(ws.char.gold ?? 0)) - listing.price;
        } else {
          const ok = await debitSilk(buyerJID, listing.price);
          if (!ok) return errMarket(ws, 'ERR_NO_JADE', 'err.market.no_silk', 'buy');
        }
        listing.status = 'sold';
        await createBoxRow({ ownerJID: buyerJID, ownerCharId: buyerCharId, kind: 'item', item: listing.stack, reason: 'purchased', readyAt: ts });
        await createBoxRow({ ownerJID: listing.sellerJID, ownerCharId: listing.sellerCharId, kind: 'currency', currency: listing.currency, amount: payout, reason: 'sale_proceeds', readyAt: ts });
      }

      if (typeof envanterPayload === 'function') frame(ws, 'inv.update', envanterPayload(ws.char));
      envanterKaydet?.(ws.char);
      const bal = await sendBalance(ws);
      frame(ws, 'market.result', { ok: true, op: 'buy', id, gold: bal.gold, silk: bal.silk, key: 'sys.market.bought' });
    } finally {
      listingLocks.delete(id);
    }
  }

  async function handleCancel(ws, d) {
    const id = String(d?.id ?? '').trim();
    if (!id || listingLocks.has(id)) return errMarket(ws, 'ERR_BUSY', 'err.market.busy', 'cancel');
    listingLocks.add(id);
    try {
      const cid = Number(ws.char.id);
      const listing = (await loadActiveListings()).find((l) => l.id === id && l.sellerCharId === cid);
      if (!listing) return errMarket(ws, 'ERR_NOT_FOUND', 'err.market.not_found', 'cancel');

      const readyAt = nowFn() + MARKET_CANCEL_HOLD_MIN * 60_000;
      if (web && sql && (await semayiKur())) {
        // Atomic cancel + return-box creation (prevents seller getting item + sale payout!)
        const tx = new sql.Transaction(web);
        await tx.begin();
        try {
          const cls = await new sql.Request(tx).input('id', sql.VarChar(32), id).query(`
            UPDATE dbo.WebMarketListing SET Status = 'cancelled', ClosedAt = SYSUTCDATETIME()
            WHERE ListingID = @id AND Status = 'active';
            SELECT @@ROWCOUNT AS affected;
          `);
          if (Number(cls.recordset?.[0]?.affected ?? 0) !== 1) {
            await tx.rollback();
            return errMarket(ws, 'ERR_NOT_FOUND', 'err.market.not_found', 'cancel');
          }
          await new sql.Request(tx)
            .input('id', sql.VarChar(32), newId('bx'))
            .input('oj', sql.Int, listing.sellerJID).input('oc', sql.Int, cid)
            .input('k', sql.VarChar(16), 'item').input('cur', sql.VarChar(8), null)
            .input('amt', sql.BigInt, '0').input('sj', sql.NVarChar(sql.MAX), JSON.stringify(listing.stack))
            .input('rsn', sql.NVarChar(80), 'cancelled').input('rdy', sql.DateTime2, new Date(readyAt))
            .query(`
              INSERT INTO dbo.WebMarketBox (BoxID, OwnerJID, OwnerCharID, Kind, Currency, Amount, StackJson, Reason, ReadyAt)
              VALUES (@id, @oj, @oc, @k, @cur, @amt, @sj, @rsn, @rdy)
            `);
          await tx.commit();
        } catch (e) {
          try { await tx.rollback(); } catch { /* ignore */ }
          throw e;
        }
      } else {
        listing.status = 'cancelled';
        await createBoxRow({
          ownerJID: listing.sellerJID, ownerCharId: cid, kind: 'item',
          item: listing.stack, reason: 'cancelled', readyAt,
        });
      }
      frame(ws, 'market.result', { ok: true, op: 'cancel', id, key: 'sys.market.cancelled' });
    } finally {
      listingLocks.delete(id);
    }
  }

  async function markBoxClaimed(boxId) {
    if (web && sql && (await semayiKur())) {
      const r = await web.request().input('id', sql.VarChar(32), boxId).query(`
        UPDATE dbo.WebMarketBox SET ClaimedAt = SYSUTCDATETIME()
        WHERE BoxID = @id AND ClaimedAt IS NULL;
        SELECT @@ROWCOUNT AS affected;
      `);
      return Number(r.recordset?.[0]?.affected ?? 0) === 1;
    }
    const b = memBox.get(boxId);
    if (!b || b.claimedAt) return false;
    b.claimedAt = nowFn();
    return true;
  }

  async function handleClaim(ws, d) {
    if (ws.char?.dead) return errMarket(ws, 'ERR_DEAD', 'err.market.dead', 'claim');
    const all = d?.all === true;
    const boxId = d?.boxId ? String(d.boxId) : null;
    const rows = await loadBoxRows(ws.char.id);
    const targets = all ? rows : rows.filter((b) => b.id === boxId);
    if (!targets.length) return errMarket(ws, 'ERR_NOT_FOUND', 'err.market.box_empty', 'claim');

    const ts = nowFn();
    let claimed = 0;
    for (const b of targets) {
      if (b.readyAt > ts || claimLocks.has(b.id)) continue;
      claimLocks.add(b.id);
      try {
        if (b.kind === 'item' && b.item) {
          if (!Array.isArray(ws.char.bag)) continue;
          const empty = ws.char.bag.findIndex((s) => !s);
          if (empty < 0) {
            if (!all) return errMarket(ws, 'ERR_BAG_FULL', 'err.market.bag_full', 'claim');
            continue;
          }
          // Atomic claim check FIRST prevents double-delivery
          if (!(await markBoxClaimed(b.id))) continue;
          ws.char.bag[empty] = JSON.parse(JSON.stringify(b.item));
          claimed++;
        } else if (b.kind === 'currency' && b.amount > 0) {
          if (b.currency === 'gold') {
            const next = Math.round(Number(ws.char.gold ?? 0)) + b.amount;
            if (next > GOLD_CAP) {
              if (!all) return errMarket(ws, 'ERR_VALIDATION', 'err.gold_cap', 'claim');
              continue;
            }
            if (!(await markBoxClaimed(b.id))) continue;
            ws.char.gold = next;
            claimed++;
          } else if (b.currency === 'silk') {
            if (!(await markBoxClaimed(b.id))) continue;
            await creditSilk(Number(ws.user?.JID ?? 0), b.amount);
            claimed++;
          }
        }
      } finally {
        claimLocks.delete(b.id);
      }
    }

    if (claimed > 0) {
      if (typeof envanterPayload === 'function') frame(ws, 'inv.update', envanterPayload(ws.char));
      envanterKaydet?.(ws.char);
    }
    const bal = await sendBalance(ws);
    frame(ws, 'market.result', { ok: claimed > 0, op: 'claim', claimed, gold: bal.gold, silk: bal.silk });
  }

  function mesaj(ws, t, d) {
    if (!ISLENEN.has(t)) return false;
    if (!ws?.isAuthed || !ws.char) return false;
    switch (t) {
      case 'market.list':
        handleList(ws, d ?? {}).catch((e) => log?.('market.list err:', String(e.message).slice(0, 80)));
        return true;
      case 'market.mine':
        handleMine(ws).catch((e) => log?.('market.mine err:', String(e.message).slice(0, 80)));
        return true;
      case 'market.box':
        handleBox(ws).catch((e) => log?.('market.box err:', String(e.message).slice(0, 80)));
        return true;
      case 'market.balance':
        sendBalance(ws).catch((e) => log?.('market.balance err:', String(e.message).slice(0, 80)));
        return true;
      case 'market.sell':
        handleSell(ws, d ?? {}).catch((e) => log?.('market.sell err:', String(e.message).slice(0, 80)));
        return true;
      case 'market.buy':
        handleBuy(ws, d ?? {}).catch((e) => log?.('market.buy err:', String(e.message).slice(0, 80)));
        return true;
      case 'market.cancel':
        handleCancel(ws, d ?? {}).catch((e) => log?.('market.cancel err:', String(e.message).slice(0, 80)));
        return true;
      case 'market.claim':
        handleClaim(ws, d ?? {}).catch((e) => log?.('market.claim err:', String(e.message).slice(0, 80)));
        return true;
      default:
        return false;
    }
  }

  return {
    mesaj,
    webBagla,
    _ic: { setMemSilk: (jid, amt) => memSilk.set(jid, amt), readSilk, metaPayload, loadActiveListings, loadBoxRows },
  };
}

export default { kur };
