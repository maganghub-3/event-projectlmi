import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { hashPassword } from "../src/lib/auth.js";
import { EVENT_CATEGORIES } from "../src/constants/event-categories.js";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

const AKUN = [
  {
    nama: "superadmin",
    email: "superadmin@gmail.com",
    password: "12345",
    peran: "SUPER_ADMIN",
  },
  {
    nama: "adminevent",
    email: "adminevent@gmail.com",
    password: "12345",
    peran: "ADMIN_EVENT",
  },
  {
    nama: "pembeli",
    email: "pembeli@gmail.com",
    password: "12345",
    peran: "PEMBELI",
  },
];

async function seedAkun(akun) {
  const existing = await prisma.pengguna.findUnique({
    where: { email: akun.email },
  });

  const data = {
    nama: akun.nama,
    kataSandiHash: hashPassword(akun.password),
    peran: akun.peran,
    status: "AKTIF",
  };

  if (existing) {
    await prisma.pengguna.update({
      where: { email: akun.email },
      data,
    });
    console.log(`${akun.peran} diperbarui: ${akun.email}`);
    return;
  }

  const user = await prisma.pengguna.create({
    data: { email: akun.email, ...data },
  });
  console.log(`${akun.peran} dibuat: ${user.email}`);
}

async function seedKategoriEvent() {
  for (const cat of EVENT_CATEGORIES) {
    await prisma.kategoriEvent.upsert({
      where: { id: cat.id },
      update: { label: cat.label },
      create: { id: cat.id, label: cat.label },
    });

    for (const sub of cat.subCategories) {
      const exists = await prisma.subKategoriEvent.findFirst({
        where: { kategoriEventId: cat.id, label: sub },
        select: { id: true },
      });
      if (!exists) {
        await prisma.subKategoriEvent.create({
          data: { kategoriEventId: cat.id, label: sub },
        });
      }
    }

    console.log(`Kategori event disiapkan: ${cat.id}`);
  }
}

async function main() {
  for (const akun of AKUN) {
    await seedAkun(akun);
  }
  await seedKategoriEvent();
}

main()
  .catch((err) => {
    console.error("Gagal menjalankan seeder:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });