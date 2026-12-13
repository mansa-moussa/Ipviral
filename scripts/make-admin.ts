// Usage : npx tsx scripts/make-admin.ts email@exemple.com
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const email = process.argv[2]?.toLowerCase();
if (!email) throw new Error("email requis");
db.user.update({ where: { email }, data: { role: "ADMIN" } }).then((u) => console.log(`${u.email} est ADMIN`)).finally(() => db.$disconnect());
