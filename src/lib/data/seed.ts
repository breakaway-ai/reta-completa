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
  const courts: Omit<Court, "peyBankAccountId" | "codiStatus" | "active" | "createdAt">[] = [
    {
      id: "court-norte",
      ownerId: "user-owner",
      name: "Cancha Norte",
      venue: "Deportivo Norte",
      sport: "futbol",
      hourlyPriceCents: 120_000,
      clabe: clabe("01218000111111111"),
    },
    {
      id: "court-luna",
      ownerId: "user-owner",
      name: "Pádel Luna",
      venue: "Club Luna",
      sport: "padel",
      hourlyPriceCents: 70_000,
      clabe: clabe("01402700022222222"),
    },
    {
      id: "court-valle",
      ownerId: "user-owner",
      name: "Tenis Del Valle",
      venue: "Del Valle",
      sport: "tenis",
      hourlyPriceCents: 60_000,
      clabe: clabe("02118000033333333"),
    },
    {
      id: "court-roma",
      ownerId: "user-owner",
      name: "Básquet Roma",
      venue: "Roma Norte",
      sport: "basquet",
      hourlyPriceCents: 90_000,
      clabe: clabe("07218000044444444"),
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
