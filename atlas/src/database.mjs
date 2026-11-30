import { DatabaseSync } from 'node:sqlite';
export function openDatabase(path) {
 const db = new DatabaseSync(path);
 db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS companies(id INTEGER PRIMARY KEY, name TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, company_id INTEGER NOT NULL REFERENCES companies(id), email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('administrador','editor')), active INTEGER NOT NULL DEFAULT 1);
 CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id), csrf TEXT NOT NULL, expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS clients(id INTEGER PRIMARY KEY, company_id INTEGER NOT NULL REFERENCES companies(id), name TEXT NOT NULL, email TEXT NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, UNIQUE(id, company_id));
 CREATE TABLE IF NOT EXISTS contracts(id INTEGER PRIMARY KEY, company_id INTEGER NOT NULL REFERENCES companies(id), client_id INTEGER NOT NULL, title TEXT NOT NULL, start TEXT NOT NULL, end TEXT NOT NULL, UNIQUE(id,company_id), FOREIGN KEY(client_id, company_id) REFERENCES clients(id,company_id));
 CREATE TABLE IF NOT EXISTS documents(id INTEGER PRIMARY KEY, company_id INTEGER NOT NULL, contract_id INTEGER NOT NULL, name TEXT NOT NULL, hash TEXT NOT NULL, content BLOB NOT NULL, FOREIGN KEY(contract_id,company_id) REFERENCES contracts(id,company_id));
 CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, at TEXT NOT NULL, company_id INTEGER NOT NULL, actor INTEGER, action TEXT NOT NULL, object_id TEXT NOT NULL, result TEXT NOT NULL);
 CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT,'Auditoria inmutable'); END;
 CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT,'Auditoria inmutable'); END;`);
 return db;
}
