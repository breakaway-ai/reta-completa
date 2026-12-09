import { hashPassword } from "@/lib/auth/passwords";
import { clabeCheckDigit } from "@/lib/domain/clabe";
import { emptyData, type Court, type Data, type User } from "@/lib/domain/model";

function clabe(first17: string): string {
  return first17 + String(clabeCheckDigit(first17));
}

const NOW = "2026-12-01T18:00:00.000Z";

function user(partial: Pick<User, "id" | "role" | "name" | "email" | "phone10" | "clabe">): User {
  const password = hashPassword("reta-demo", `salt-${partial.id}`);
  return {
    ...partial,
    passwordHash: password.hash,
    passwordSalt: password.salt,
    peyBankAccountId: `mock_ba_${partial.id}`,
    codiStatus: "active",
    createdAt: NOW,
  };
}

export function seedData(): Data {
  const data = emptyData();
  data.users.push(
    user({
      id: "user-captain",
      role: "captain",
      name: "Beto Ríos",
      email: "beto@reta.completa",
      phone10: "5511111111",
      clabe: clabe("01218000999999999"),
    }),
    user({
      id: "user-owner",
      role: "owner",
      name: "Lupe Canales",
      email: "lupe@reta.completa",
      phone10: "5522222222",
      clabe: clabe("01402700022222222"),
    }),
  );
  const hours = "Próximos 7 días, 7:00–22:00";
  const courts: Omit<Court, "peyBankAccountId" | "codiStatus" | "active" | "createdAt">[] = [
    {
      id: "court-juriquilla",
      ownerId: "user-owner",
      name: "Pádel Juriquilla",
      venue: "Juriquilla, Querétaro",
      sport: "padel",
      hourlyPriceCents: 70_000,
      depositCents: 20_000,
      availability: hours,
      clabe: clabe("01218000111111111"),
    },
    {
      id: "court-centro-sur",
      ownerId: "user-owner",
      name: "Pádel Centro Sur",
      venue: "Centro Sur, Querétaro",
      sport: "padel",
      hourlyPriceCents: 65_000,
      depositCents: 20_000,
      availability: hours,
      clabe: clabe("01402700022222222"),
    },
    {
      id: "court-zibata",
      ownerId: "user-owner",
      name: "Pádel Zibatá",
      venue: "Zibatá, Querétaro",
      sport: "padel",
      hourlyPriceCents: 80_000,
      depositCents: 25_000,
      availability: "Próximos 7 días, 8:00–23:00",
      clabe: clabe("02118000033333333"),
    },
    {
      id: "court-condesa",
      ownerId: "user-owner",
      name: "Pádel Condesa",
      venue: "Condesa, CDMX",
      sport: "padel",
      hourlyPriceCents: 90_000,
      depositCents: 25_000,
      availability: hours,
      clabe: clabe("07218000044444444"),
    },
    {
      id: "court-del-valle",
      ownerId: "user-owner",
      name: "Pádel Del Valle",
      venue: "Del Valle, CDMX",
      sport: "padel",
      hourlyPriceCents: 85_000,
      depositCents: 20_000,
      availability: "Próximos 7 días, 7:00–21:00",
      clabe: clabe("01218000555555555"),
    },
    {
      id: "court-futbol-norte",
      ownerId: "user-owner",
      name: "Fútbol Norte",
      venue: "Deportivo Norte, CDMX",
      sport: "futbol",
      hourlyPriceCents: 120_000,
      depositCents: 30_000,
      availability: "Próximos 7 días, 8:00–22:00",
      clabe: clabe("01418000666666666"),
    },
  ];
  for (const court of courts) {
    data.courts.push({
      ...court,
      peyBankAccountId: `mock_ba_${court.id}`,
      codiStatus: "active",
      active: true,
      createdAt: NOW,
    });
  }
  return data;
}
