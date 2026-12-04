@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
echo.
echo ============================================================
echo   KrissDent Imersive Experience - pregatire completa
echo ============================================================
echo.

where node >nul 2>nul || (echo Node.js nu este instalat. Instaleaza Node 22 sau mai nou de pe nodejs.org si ruleaza din nou. & pause & exit /b 1)

if not exist ".env.local" (
  copy ".env.example" ".env.local" >nul
  node -e "const fs=require('fs');const s=require('crypto').randomBytes(48).toString('base64url');fs.writeFileSync('.env.local',fs.readFileSync('.env.local','utf8').replace(/^AUTH_SECRET=.*$/m,'AUTH_SECRET='+s))"
  echo A fost creat .env.local cu un AUTH_SECRET generat automat.
  echo Se deschide Notepad: completeaza DATABASE_URL, de exemplu
  echo   postgresql://UTILIZATOR:PAROLA@127.0.0.1:5432/krissdent
  echo apoi salveaza si inchide Notepad.
  notepad ".env.local"
)

findstr /R /C:"^DATABASE_URL=..*" ".env.local" >nul || (echo DATABASE_URL este gol in .env.local. Completeaza-l si ruleaza din nou. & pause & exit /b 1)

echo.
echo [1/9] Curatare fisiere Csiki nefolosite + mutare .github
node tools\cleanup-csiki.mjs || goto :fail

echo.
echo [2/9] npm install
call npm install || goto :fail

echo.
echo [3/9] Creare baza de date (daca lipseste)
node tools\ensure-database.mjs || goto :fail

echo.
echo [4/9] db:generate
call npm run db:generate || goto :fail

echo.
echo [5/9] db:migrate
call npm run db:migrate || goto :fail

echo.
echo [6/9] Teste
call npm test || goto :fail

echo.
echo [7/9] Cont SUPER_ADMIN pentru Cristian (iti cere email si parola)
call npm run provision:super-admin
if errorlevel 1 echo (Contul exista deja sau pasul a fost sarit. Continui.)

echo.
echo [8/9] Locatia KrissDent + premii de start + cont admin@krissdent.ro
call npm run provision:krissdent || goto :fail

echo.
echo [9/9] Build de productie
call npm run build || goto :fail

echo.
echo ============================================================
echo   GATA. Porneste site-ul cu:  npm run dev   (http://localhost:3000)
echo   Parola temporara a lui admin@krissdent.ro este afisata mai sus.
echo ============================================================
pause
exit /b 0

:fail
echo.
echo *** A aparut o eroare la pasul de mai sus. Copiaza textul erorii in Cursor / Antigravity
echo *** si cere-i sa o repare, apoi ruleaza din nou RUN_TONIGHT.cmd (poate fi rulat de mai multe ori).
pause
exit /b 1
