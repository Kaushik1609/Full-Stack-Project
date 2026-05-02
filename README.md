# Online Retail Store (Swing + MySQL)

Mini project: an e-commerce store database + desktop UI.

## Features
- Order placement + status tracking
- Real-time inventory updates (transactional)
- Customer order history

## Tech
- Java (Swing) + JDBC
- MySQL 8+

## Setup (MySQL)
Create the database and seed data:

```sql
SOURCE sql/schema.sql;
SOURCE sql/procedures.sql;
```

## Setup (Java)
1. Download the JDBC driver into `lib/`:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\download-mysql-connector.ps1
```

2. Update DB credentials in `config\db.properties`.

3. Compile and run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\run.ps1
```

