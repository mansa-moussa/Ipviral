-- La source n'est plus forcément ProxyWing (pool multi-fournisseurs) : renommage sans perte.
ALTER TYPE "ProxySource" RENAME VALUE 'PROXYWING' TO 'PROVIDER';
ALTER TABLE "Proxy" ALTER COLUMN "source" SET DEFAULT 'PROVIDER';
