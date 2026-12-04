import {DatabaseSync} from 'node:sqlite';
export const limits={autocomplete:[250,7750],details:[200,6200]};
export function openLedger(filename){
 const db=new DatabaseSync(filename);
 db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS usage(bucket TEXT,kind TEXT,n INTEGER NOT NULL,PRIMARY KEY(bucket,kind)); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,expires INTEGER NOT NULL,ids TEXT NOT NULL,used INTEGER NOT NULL DEFAULT 0)');
 return db;
}
export function reserve(db,kind,now=new Date(),caps=limits){
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
 const month=day.slice(0,7);
 db.exec('BEGIN IMMEDIATE');
 try{
 const get=db.prepare('SELECT n FROM usage WHERE bucket=? AND kind=?');
 const inc=db.prepare('INSERT INTO usage VALUES(?,?,1) ON CONFLICT(bucket,kind) DO UPDATE SET n=n+1');
 if((get.get(day,kind)?.n||0)>=caps[kind][0]||(get.get(month,kind)?.n||0)>=caps[kind][1]){db.exec('ROLLBACK');return false;}
 inc.run(day,kind);inc.run(month,kind);db.exec('COMMIT');return true;
 }catch(e){db.exec('ROLLBACK');throw e;}
}
