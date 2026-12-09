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
  const venue = "Dirección dummy, no real";
  const courts: Omit<Court, "peyBankAccountId" | "codiStatus" | "active" | "createdAt">[] = [
    { id: "court-fut7-1", ownerId: "user-owner", name: "Fut 7 Dummy 1", venue, sport: "futbol", label: "FUT 7", hourlyPriceCents: 45_000, depositCents: 15_000, availability: "Próximos 7 días, 8:00–22:00", opensHour: 8, closesHour: 22, clabe: clabe("01218000717171717") },
    { id: "court-fut7-2", ownerId: "user-owner", name: "Fut 7 Dummy 2", venue, sport: "futbol", label: "FUT 7", hourlyPriceCents: 50_000, depositCents: 15_000, availability: "Próximos 7 días, 8:00–22:00", opensHour: 8, closesHour: 22, clabe: clabe("01418000727272727") },
    { id: "court-fut7-3", ownerId: "user-owner", name: "Fut 7 Dummy 3", venue, sport: "futbol", label: "FUT 7", hourlyPriceCents: 55_000, depositCents: 18_000, availability: "Próximos 7 días, 9:00–23:00", opensHour: 9, closesHour: 23, clabe: clabe("02118000737373737") },
    { id: "court-futbol-1", ownerId: "user-owner", name: "Fútbol Dummy 1", venue, sport: "futbol", label: "FÚTBOL", hourlyPriceCents: 120_000, depositCents: 30_000, availability: "Próximos 7 días, 8:00–22:00", opensHour: 8, closesHour: 22, clabe: clabe("01418000666666666") },
    { id: "court-padel-1", ownerId: "user-owner", name: "Pádel Dummy 1", venue, sport: "padel", label: "PÁDEL", hourlyPriceCents: 70_000, depositCents: 20_000, availability: "Próximos 7 días, 7:00–22:00", opensHour: 7, closesHour: 22, clabe: clabe("01218000111111111") },
    { id: "court-padel-2", ownerId: "user-owner", name: "Pádel Dummy 2", venue, sport: "padel", label: "PÁDEL", hourlyPriceCents: 80_000, depositCents: 25_000, availability: "Próximos 7 días, 8:00–23:00", opensHour: 8, closesHour: 23, clabe: clabe("01402700022222222") },
    { id: "court-tenis-1", ownerId: "user-owner", name: "Tenis Dummy 1", venue, sport: "tenis", label: "TENIS", hourlyPriceCents: 60_000, depositCents: 18_000, availability: "Próximos 7 días, 7:00–21:00", opensHour: 7, closesHour: 21, clabe: clabe("07218000747474747") },
    { id: "court-basquet-1", ownerId: "user-owner", name: "Básquet Dummy 1", venue, sport: "basquet", label: "BÁSQUET", hourlyPriceCents: 90_000, depositCents: 25_000, availability: "Próximos 7 días, 8:00–22:00", opensHour: 8, closesHour: 22, clabe: clabe("01218000757575757") },
    { id: "court-basquet-2", ownerId: "user-owner", name: "Básquet Dummy 2", venue, sport: "basquet", label: "BÁSQUET", hourlyPriceCents: 85_000, depositCents: 20_000, availability: "Próximos 7 días, 9:00–22:00", opensHour: 9, closesHour: 22, clabe: clabe("01402700767676767") },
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
