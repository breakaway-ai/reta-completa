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
      id: "court-dummy-1",
      ownerId: "user-owner",
      name: "Pádel Dummy 1",
      venue: "Dirección dummy, no real",
      sport: "padel",
      hourlyPriceCents: 70_000,
      depositCents: 20_000,
      availability: hours,
      opensHour: 7,
      closesHour: 22,
      clabe: clabe("01218000111111111"),
    },
    {
      id: "court-dummy-2",
      ownerId: "user-owner",
      name: "Pádel Dummy 2",
      venue: "Dirección dummy, no real",
      sport: "padel",
      hourlyPriceCents: 65_000,
      depositCents: 20_000,
      availability: hours,
      opensHour: 7,
      closesHour: 22,
      clabe: clabe("01402700022222222"),
    },
    {
      id: "court-dummy-3",
      ownerId: "user-owner",
      name: "Pádel Dummy 3",
      venue: "Dirección dummy, no real",
      sport: "padel",
      hourlyPriceCents: 80_000,
      depositCents: 25_000,
      availability: "Próximos 7 días, 8:00–23:00",
      opensHour: 8,
      closesHour: 23,
      clabe: clabe("02118000033333333"),
    },
    {
      id: "court-dummy-4",
      ownerId: "user-owner",
      name: "Pádel Dummy 4",
      venue: "Dirección dummy, no real",
      sport: "padel",
      hourlyPriceCents: 90_000,
      depositCents: 25_000,
      availability: hours,
      opensHour: 7,
      closesHour: 22,
      clabe: clabe("07218000044444444"),
    },
    {
      id: "court-dummy-5",
      ownerId: "user-owner",
      name: "Pádel Dummy 5",
      venue: "Dirección dummy, no real",
      sport: "padel",
      hourlyPriceCents: 85_000,
      depositCents: 20_000,
      availability: "Próximos 7 días, 7:00–21:00",
      opensHour: 7,
      closesHour: 21,
      clabe: clabe("01218000555555555"),
    },
    {
      id: "court-dummy-futbol",
      ownerId: "user-owner",
      name: "Fútbol Dummy 1",
      venue: "Dirección dummy, no real",
      sport: "futbol",
      hourlyPriceCents: 120_000,
      depositCents: 30_000,
      availability: "Próximos 7 días, 8:00–22:00",
      opensHour: 8,
      closesHour: 22,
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
