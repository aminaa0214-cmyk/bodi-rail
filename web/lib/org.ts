import { GROUPS, type Group } from "@/lib/timesheet";

/**
 * Байгууллагын бүтэц (портал /butets).
 * Хүнийг албан тушаалаар нь (ts_workers.position) хэлтэс, нэгжид байршуулна: нэрийг кодонд бичихгүй.
 * Албан тушаал солигдох, шинэ ажилтан нэмэгдэхэд бүтэц өөрөө шинэчлэгдэнэ.
 * Энд байхгүй албан тушаал "Хэлтэст хамаарал тодорхойгүй" хэсэгт (зөвхөн хүний нөөцөд) харагдана.
 */

export type OrgPerson = {
  id: string;
  full_name: string;
  position: string;
  grp: Group;
  instructor_id: string | null;
  photo_url: string | null;
  /** Порталын худалдан авалтын үүрэгтэй (staff.roles) */
  procurement: boolean;
  /** Бүтцэд гүйцэтгэж буй ажлаар нь харуулсан бол албан ёсны албан тушаал */
  official?: string;
  /** Өнөөдөр хүүхэд асрах чөлөөтэй бол дуусах өдөр (childcare_leave.sql) */
  childcare_until?: string | null;
};

/** Албан тушаалаасаа өөр хэлтэст ажилладаг хүн: худалдан авалтын үүрэгтэй бол Санхүү бүртгэлийн хэлтэст */
const PROCUREMENT = { dept: "finance" as const, title: "Худалдан авалтын инженер" };

export const BOARD = "Төлөөлөн Удирдах Зөвлөл";
export const CEO = "Гүйцэтгэх захирал";
export const CHIEF_ENGINEER = "Ерөнхий инженер";
/** Санхүү бүртгэлийн хэлтсийн дарга ч мөн. Модонд хэлтсээсээ дээр, Ерөнхий инженертэй нэг түвшинд. */
export const CHIEF_ACCOUNTANT = "Ерөнхий нягтлан бодогч";
const INSTRUCTOR = "Зааварлагч машинч";
/** Бригадын гишүүд: зааварлагч машинчаараа (ts_workers.instructor_id) бүлэглэнэ */
export const BRIGADE_POSITIONS = ["Машинч", "Машинч-Засварчин", "Туслах машинч", "Туслах машинч-Засварчин"];

type UnitDef = { key: string; title: string; positions: string[]; hasBrigades?: boolean };
type DeptDef = { title: string; head: string; positions?: string[]; units?: UnitDef[] };

export const DEPARTMENTS = {
  rolling: {
    title: "Хөдлөх бүрэлдэхүүний хэлтэс",
    head: "Хөдлөх бүрэлдэхүүний ахлах инженер",
    units: [
      { key: "wagon", title: "Вагоны нэгж", positions: ["Вагоны инженер"] },
      { key: "loco", title: "Зүтгүүрийн нэгж", positions: ["Зүтгүүрийн инженер"], hasBrigades: true },
      { key: "repair", title: "Засварын нэгж", positions: ["Зүтгүүрийн засварын инженер", "Түлш, тос, тослох мат/цехийн дарга"] },
    ],
  },
  transport: {
    title: "Тээврийн хэлтэс",
    head: "Тээвэр зохион байгуулалтын инженер",
    positions: ["Чингэлэг өргөгчийн оператор", "Ачаа вагон хүлээлцэгч", "Төмөр замын тээврийн тооцооны оператор"],
  },
  hr: { title: "Хүний нөөц, захиргааны хэлтэс", head: "Хүний нөөцийн мэргэжилтэн", positions: ["Захиргааны жолооч"] },
  finance: {
    title: "Санхүү бүртгэлийн хэлтэс",
    head: CHIEF_ACCOUNTANT,
    positions: ["Нягтлан бодогч", "Эдийн засагч", "Худалдан авалтын мэргэжилтэн"],
  },
} satisfies Record<string, DeptDef>;
export type DeptKey = keyof typeof DEPARTMENTS;

/**
 * Гүйцэтгэх захирлын доорх мод: албан тушаал (доороо салбартай), хэлтэс, эсвэл pass.
 * pass = захиралд шууд харьяалагдах хэлтсийг бусад хэлтэстэй нэг түвшинд харуулах (дунд нь хайрцаггүй шугам).
 */
export type TreeNode = { position: string; children: TreeChild[] };
export type TreeChild = TreeNode | DeptKey | { pass: DeptKey };
export const CEO_CHILDREN: TreeChild[] = [
  { position: CHIEF_ENGINEER, children: ["rolling", "transport"] },
  { pass: "hr" },
  { position: CHIEF_ACCOUNTANT, children: ["finance"] },
];

export type Brigade = { instructor: OrgPerson; group: string | null; members: OrgPerson[] };
/** vacant: жагсаалтад байгаа ч хүнгүй албан тушаал (сул орон тоо). Хүн томилогдмогц өөрөө алга болно. */
export type Unit = UnitDef & { members: OrgPerson[]; brigades: Brigade[]; loose: OrgPerson[]; vacant: string[]; count: number };
export type Dept = {
  key: DeptKey;
  title: string;
  headTitle: string;
  heads: OrgPerson[];
  members: OrgPerson[];
  vacant: string[];
  units: Unit[];
  count: number;
};
export type Org = { top: Map<string, OrgPerson[]>; depts: Record<DeptKey, Dept>; unassigned: OrgPerson[]; total: number };

/** Бригадын ажилтан (машинч, туслах машинч, зааварлагч): маршрутад бичигддэг */
export const isBrigadePosition = (position: string | null | undefined) => {
  const pos = position?.trim() ?? "";
  return pos === INSTRUCTOR || BRIGADE_POSITIONS.includes(pos);
};

/** Гүйцэтгэх захирал, Ерөнхий инженер: хэлтэст хамаарахгүй */
export const MANAGEMENT = "Удирдлага";

/**
 * Албан тушаалаас хэлтэс, нэгжийн нэр (бүтцийн хуудастай ижил дүрмээр): "Хөдлөх бүрэлдэхүүний хэлтэс, Зүтгүүрийн нэгж".
 * Худалдан авалтын үүрэгтэй бол Санхүү бүртгэлийн хэлтэс. Бүтцэд байхгүй албан тушаал бол null.
 */
export function departmentOf(position: string | null | undefined, procurement = false): string | null {
  const pos = position?.trim() ?? "";
  if (procurement) return DEPARTMENTS[PROCUREMENT.dept].title;
  if (pos === CEO || pos === CHIEF_ENGINEER) return MANAGEMENT;
  if (pos === INSTRUCTOR || BRIGADE_POSITIONS.includes(pos)) {
    const loco = DEPARTMENTS.rolling.units.find((u) => u.hasBrigades)!;
    return `${DEPARTMENTS.rolling.title}, ${loco.title}`;
  }
  for (const d of Object.values(DEPARTMENTS) as DeptDef[]) {
    if (pos === d.head || d.positions?.includes(pos)) return d.title;
    const unit = d.units?.find((u) => u.positions.includes(pos));
    if (unit) return `${d.title}, ${unit.title}`;
  }
  return null;
}

/** Ажилтны хэлтэс: бүтцэд байгаа албан тушаал бол автоматаар, үгүй бол хүний нөөцийн бичсэн (staff.department) */
export function staffDepartment(s: { department: string | null; position: string | null; roles: readonly string[] }) {
  return departmentOf(s.position, s.roles.includes("procurement")) ?? s.department;
}

/** Бригадын гишүүдийн дийлэнх нь аль бүлэгт (Сайт-A, Сайт-Б) байгаа вэ */
function mainGroup(people: OrgPerson[]) {
  const n = new Map<Group, number>();
  for (const p of people) n.set(p.grp, (n.get(p.grp) ?? 0) + 1);
  const best = [...n].sort((a, b) => b[1] - a[1])[0];
  return best ? GROUPS[best[0]] : null;
}

export function buildOrg(people: OrgPerson[]): Org {
  // Албан тушаалд хүн бий эсэх (өөр хэлтэст ажилладаг ч тухайн албан тушаалыг эзэлж буйг сул гэж тооцохгүй)
  const held = new Set(people.map((p) => p.position));
  const vacantOf = (positions: string[]) => positions.filter((pos) => !held.has(pos));
  const used = new Set<string>();
  const pick = (pred: (p: OrgPerson) => boolean) => {
    const list = people.filter((p) => !used.has(p.id) && pred(p));
    for (const p of list) used.add(p.id);
    return list;
  };
  const byPos = (...positions: string[]) => pick((p) => positions.includes(p.position));

  const top = new Map<string, OrgPerson[]>([
    [CEO, byPos(CEO)],
    [CHIEF_ENGINEER, byPos(CHIEF_ENGINEER)],
  ]);
  // Худалдан авалт хариуцдаг хүн албан тушаалаас үл хамааран Санхүү бүртгэлийн хэлтэст, гүйцэтгэж буй ажлаар нь
  const financeDef: DeptDef = DEPARTMENTS[PROCUREMENT.dept];
  const financePositions = [financeDef.head, ...(financeDef.positions ?? [])];
  const procurement = pick((p) => p.procurement).map((p) =>
    financePositions.includes(p.position) ? p : { ...p, position: PROCUREMENT.title, official: p.position },
  );
  const instructors = byPos(INSTRUCTOR);

  const depts = {} as Record<DeptKey, Dept>;
  for (const key of Object.keys(DEPARTMENTS) as DeptKey[]) {
    const d: DeptDef = DEPARTMENTS[key];
    // Чөлөөтэй хүн хэлтсийн даргаар биш, ажилтнуудын дунд харагдана
    const heads = pick((p) => p.position === d.head && !p.childcare_until);
    const onLeave = byPos(d.head);
    const members = [...onLeave, ...byPos(...(d.positions ?? [])), ...(key === PROCUREMENT.dept ? procurement : [])];
    const units = (d.units ?? []).map((u): Unit => {
      const unitMembers = byPos(...u.positions);
      const brigades = u.hasBrigades
        ? instructors.map((i) => {
            const m = pick((p) => p.instructor_id === i.id && BRIGADE_POSITIONS.includes(p.position));
            return { instructor: i, group: mainGroup(m), members: m };
          })
        : [];
      // Зааварлагч оноогоогүй бригадын гишүүд
      const loose = u.hasBrigades ? pick((p) => BRIGADE_POSITIONS.includes(p.position)) : [];
      const count = unitMembers.length + loose.length + brigades.reduce((n, b) => n + 1 + b.members.length, 0);
      return { ...u, members: unitMembers, brigades, loose, vacant: vacantOf(u.positions), count };
    });
    const count = heads.length + members.length + units.reduce((n, u) => n + u.count, 0);
    depts[key] = { key, title: d.title, headTitle: d.head, heads, members, vacant: vacantOf(d.positions ?? []), units, count };
  }

  return { top, depts, unassigned: people.filter((p) => !used.has(p.id)), total: people.length };
}
