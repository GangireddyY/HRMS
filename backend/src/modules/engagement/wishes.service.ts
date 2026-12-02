import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Op, type Transaction } from 'sequelize';
import sharp from 'sharp';
import {
  ANNIVERSARY_TEMPLATES,
  BIRTHDAY_TEMPLATES,
  FESTIVAL_CATALOG,
  WISH_IMAGE_ALIGNS,
  WISH_IMAGE_FITS,
  WISH_IMAGE_SIZES,
  type FestivalKey,
  type WishImageAlign,
  type WishImageFit,
  type WishImageSize,
  type WishKind,
} from '../../contracts';
import type { AuthContext } from '../../common/auth/auth-context';
import { paginationArgs, paginationMeta, type PaginationQueryDto } from '../../common/dto/pagination.dto';
import { AppError } from '../../common/errors/app-error';
import { PaginatedResult } from '../../common/interceptors/response-envelope.interceptor';
import { DatabaseService } from '../../database/database.service';
import { CelebrationWish, CelebrationWishImage, type WishImageSource } from '../../database/models/engagement.models';
import { Department, Designation, Employee, OrganizationMembership, User } from '../../database/models';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { fullName, organizationToday, personRef, userIdsOf } from '../employees/employee-people';
import { NotificationsService } from '../notifications/notifications.service';
import { detectImageType, type UploadedImage } from '../organizations/organization-logo.service';
import type { SendWishDto } from './dto/engagement.dto';

const PERSON = ['id', 'employeeCode', 'firstName', 'lastName', 'departmentId', 'designationId', 'dateOfBirth', 'dateOfJoining', 'status', 'membershipId'];
const WISH_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const WISH_IMAGE_UPLOAD_LIMIT_BYTES = 2 * WISH_IMAGE_MAX_BYTES;
const WISH_IMAGE_MAX_EDGE = 1200;
const WISH_IMAGE_STORED_MAX = 1024 * 1024;

export { WISH_IMAGE_UPLOAD_LIMIT_BYTES };

type FestivalEntry = (typeof FESTIVAL_CATALOG)[number];

const personInclude = [
  { model: Department, attributes: ['id', 'name'] },
  { model: Designation, attributes: ['id', 'name'] },
  {
    model: OrganizationMembership,
    attributes: ['id', 'status'],
    include: [{ model: User, attributes: ['id', 'avatarUrl'] }],
  },
];

/** Birthday, work-anniversary and festival wishes — modern greetings HR can send in one click. */
@Injectable()
export class WishesService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Occasions for the next 14 days (and today), with whether a wish was already sent. */
  async occasions(auth: AuthContext) {
    const orgId = auth.organizationId!;
    const today = await organizationToday(orgId);
    const horizon = addDays(today, 14);
    const year = Number(today.slice(0, 4));

    const people = await Employee.findAll({
      where: { organizationId: orgId, status: ['ACTIVE', 'ON_NOTICE'] },
      attributes: PERSON,
      include: personInclude,
      order: [['firstName', 'ASC']],
    });

    const birthdays = people
      .filter((e) => e.dateOfBirth)
      .map((e) => {
        const date = nextOccurrence(e.dateOfBirth!, today);
        const age = yearsBetween(e.dateOfBirth!, date);
        return { kind: 'BIRTHDAY' as const, date, employee: personCard(e), years: age, label: 'Birthday' };
      })
      .filter((x) => x.date >= today && x.date <= horizon)
      .sort((a, b) => a.date.localeCompare(b.date) || a.employee.name.localeCompare(b.employee.name));

    const anniversaries = people
      .filter((e) => e.dateOfJoining)
      .map((e) => {
        const date = nextOccurrence(e.dateOfJoining!, today);
        const years = yearsBetween(e.dateOfJoining!, date);
        return { kind: 'WORK_ANNIVERSARY' as const, date, employee: personCard(e), years, label: `${years}-year work anniversary` };
      })
      .filter((x) => x.years > 0 && x.date >= today && x.date <= horizon)
      .sort((a, b) => a.date.localeCompare(b.date) || a.employee.name.localeCompare(b.employee.name));

    // Full year of upcoming festivals so HR always has a full, aligned grid (not only the next 14 days).
    const festivals = FESTIVAL_CATALOG.map((f) => {
      const date = festivalDate(f, year, today);
      return {
        kind: 'FESTIVAL' as const,
        date,
        festivalKey: f.key,
        label: f.label,
        emoji: f.emoji,
        blurb: f.blurb,
        templates: [...f.templates],
      };
    })
      .filter((f) => f.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date));

    const festivalHorizon = festivals.reduce((max, f) => (f.date > max ? f.date : max), horizon);
    const sent = await CelebrationWish.findAll({
      where: {
        organizationId: orgId,
        occasionDate: { [Op.between]: [today, festivalHorizon] },
      },
      attributes: ['kind', 'festivalKey', 'employeeId', 'occasionDate', 'id'],
    });

    const sentPerson = new Set(sent.filter((s) => s.employeeId).map((s) => `${s.kind}:${s.employeeId}:${s.occasionDate}`));
    const sentFestival = new Set(sent.filter((s) => s.festivalKey).map((s) => `${s.festivalKey}:${s.occasionDate}`));

    return {
      today,
      birthdays: birthdays.map((b) => ({ ...b, sent: sentPerson.has(`BIRTHDAY:${b.employee.id}:${b.date}`), templates: fillName(BIRTHDAY_TEMPLATES, b.employee.name) })),
      anniversaries: anniversaries.map((a) => ({
        ...a,
        sent: sentPerson.has(`WORK_ANNIVERSARY:${a.employee.id}:${a.date}`),
        templates: fillAnniversary(ANNIVERSARY_TEMPLATES, a.employee.name, a.years),
      })),
      festivals: festivals.map((f) => ({ ...f, sent: sentFestival.has(`${f.festivalKey}:${f.date}`) })),
      catalog: FESTIVAL_CATALOG.map((f) => ({ key: f.key, label: f.label, emoji: f.emoji, blurb: f.blurb, templates: [...f.templates] })),
    };
  }

  async feed(auth: AuthContext, query: PaginationQueryDto) {
    const { rows, count } = await CelebrationWish.findAndCountAll({
      where: { organizationId: auth.organizationId! },
      include: [{ model: Employee, attributes: PERSON, include: personInclude }],
      order: [['createdAt', 'DESC']],
      ...paginationArgs(query),
    });
    return new PaginatedResult(rows.map((w) => this.present(w)), paginationMeta(query, count));
  }

  async mine(auth: AuthContext) {
    const today = await organizationToday(auth.organizationId!);
    const membership = await OrganizationMembership.findOne({
      where: { userId: auth.userId, organizationId: auth.organizationId!, status: 'ACTIVE' },
      attributes: ['id'],
    });
    if (!membership) return { today, wishes: [] as ReturnType<WishesService['present']>[] };
    const me = await Employee.findOne({ where: { membershipId: membership.id, organizationId: auth.organizationId! }, attributes: ['id'] });
    if (!me) return { today, wishes: [] as ReturnType<WishesService['present']>[] };
    const rows = await CelebrationWish.findAll({
      where: {
        organizationId: auth.organizationId!,
        occasionDate: today,
        [Op.or]: [{ employeeId: me.id }, { kind: 'FESTIVAL' }],
      },
      include: [{ model: Employee, attributes: PERSON, include: personInclude }],
      order: [['createdAt', 'DESC']],
      limit: 10,
    });
    return { today, wishes: rows.map((w) => this.present(w)) };
  }

  async send(auth: AuthContext, dto: SendWishDto, file?: UploadedImage) {
    const orgId = auth.organizationId!;
    const today = await organizationToday(orgId);
    const imageSource = resolveImageSource(dto.imageSource, !!file?.buffer?.length, dto.kind);
    const imageFit = pickEnum(dto.imageFit, WISH_IMAGE_FITS, 'COVER');
    const imageAlign = pickEnum(dto.imageAlign, WISH_IMAGE_ALIGNS, 'CENTER');
    const imageSize = pickEnum(dto.imageSize, WISH_IMAGE_SIZES, 'MD');
    const imageZoom = clampZoom(dto.imageZoom);

    if (dto.kind === 'FESTIVAL') {
      if (!dto.festivalKey) throw AppError.validation([{ field: 'festivalKey', message: 'Choose a festival' }]);
      if (imageSource === 'PROFILE') throw AppError.validation([{ field: 'imageSource', message: 'Festival wishes use an uploaded image or none' }]);
      const festival = FESTIVAL_CATALOG.find((f) => f.key === dto.festivalKey);
      if (!festival) throw AppError.validation([{ field: 'festivalKey', message: 'Unknown festival' }]);
      const date = festivalDate(festival, Number(today.slice(0, 4)), today);
      if (date < today) throw AppError.badRequest('This festival has already passed for this year');
      const message = (dto.message?.trim() || festival.templates[0]!).slice(0, 1000);
      const emoji = sanitizeWishEmoji(dto.emoji) || festival.emoji;
      const title = `${emoji} ${festival.label} wishes`;
      return this.createWish(auth, {
        kind: 'FESTIVAL',
        festivalKey: festival.key,
        employeeId: null,
        title,
        message,
        occasionDate: date,
        imageSource,
        imageFit,
        imageAlign,
        imageSize,
        imageZoom,
        file,
        notifyAll: true,
        notifyEmployeeIds: [],
        summary: `Sent ${festival.label} wishes`,
      });
    }

    if (!dto.employeeId) throw AppError.validation([{ field: 'employeeId', message: 'Choose a person' }]);
    const employee = await Employee.findOne({
      where: { id: dto.employeeId, organizationId: orgId, status: ['ACTIVE', 'ON_NOTICE'] },
      attributes: PERSON,
      include: personInclude,
    });
    if (!employee) throw AppError.notFound('Employee');

    if (dto.kind === 'BIRTHDAY') {
      if (!employee.dateOfBirth) throw AppError.badRequest('This person has no date of birth on file');
      const date = nextOccurrence(employee.dateOfBirth, today);
      if (date < today || date > addDays(today, 14)) throw AppError.badRequest('Their birthday is not in the next two weeks');
      const name = fullName(employee);
      const message = (dto.message?.trim() || fillName(BIRTHDAY_TEMPLATES, name)[0]!).slice(0, 1000);
      const emoji = sanitizeWishEmoji(dto.emoji) || '🎂';
      return this.createWish(auth, {
        kind: 'BIRTHDAY',
        festivalKey: null,
        employeeId: employee.id,
        title: `${emoji} Happy birthday, ${employee.firstName}!`,
        message,
        occasionDate: date,
        imageSource,
        imageFit,
        imageAlign,
        imageSize,
        imageZoom,
        file,
        profileAvatarUrl: employee.membership?.user?.avatarUrl ?? null,
        notifyAll: true,
        notifyEmployeeIds: [employee.id],
        summary: `Sent birthday wishes to ${employee.employeeCode}`,
      });
    }

    if (!employee.dateOfJoining) throw AppError.badRequest('This person has no joining date on file');
    const date = nextOccurrence(employee.dateOfJoining, today);
    const years = yearsBetween(employee.dateOfJoining, date);
    if (years < 1) throw AppError.badRequest('Work anniversaries start from the first completed year');
    if (date < today || date > addDays(today, 14)) throw AppError.badRequest('Their work anniversary is not in the next two weeks');
    const name = fullName(employee);
    const message = (dto.message?.trim() || fillAnniversary(ANNIVERSARY_TEMPLATES, name, years)[0]!).slice(0, 1000);
    const emoji = sanitizeWishEmoji(dto.emoji) || '🎉';
    return this.createWish(auth, {
      kind: 'WORK_ANNIVERSARY',
      festivalKey: null,
      employeeId: employee.id,
      title: `${emoji} ${years}-year anniversary — ${employee.firstName}`,
      message,
      occasionDate: date,
      imageSource,
      imageFit,
      imageAlign,
      imageSize,
      imageZoom,
      file,
      profileAvatarUrl: employee.membership?.user?.avatarUrl ?? null,
      notifyAll: true,
      notifyEmployeeIds: [employee.id],
      summary: `Sent work-anniversary wishes to ${employee.employeeCode}`,
    });
  }

  async findImage(wishId: string, version: string | undefined) {
    if (!version) return null;
    const image = await CelebrationWishImage.findByPk(wishId);
    if (!image || !image.checksum.startsWith(version)) return null;
    return image;
  }

  private async createWish(
    auth: AuthContext,
    input: {
      kind: WishKind;
      festivalKey: string | null;
      employeeId: string | null;
      title: string;
      message: string;
      occasionDate: string;
      imageSource: WishImageSource;
      imageFit: WishImageFit;
      imageAlign: WishImageAlign;
      imageSize: WishImageSize;
      imageZoom: number;
      file?: UploadedImage;
      profileAvatarUrl?: string | null;
      notifyAll: boolean;
      notifyEmployeeIds: string[];
      summary: string;
    },
  ) {
    const orgId = auth.organizationId!;
    const existing = await CelebrationWish.findOne({
      where: {
        organizationId: orgId,
        kind: input.kind,
        occasionDate: input.occasionDate,
        ...(input.employeeId ? { employeeId: input.employeeId } : { festivalKey: input.festivalKey }),
      },
    });
    if (existing) throw AppError.badRequest('A wish for this occasion was already sent');

    let upload: { data: Buffer; contentType: 'image/webp'; checksum: string } | null = null;
    if (input.imageSource === 'UPLOAD') {
      upload = await normalizeWishImage(input.file);
    } else if (input.imageSource === 'PROFILE' && !input.profileAvatarUrl) {
      throw AppError.badRequest('This person has no profile photo yet — upload an image instead');
    }

    const wish = await this.db.transaction(async (transaction) => {
      const created = await CelebrationWish.create(
        {
          organizationId: orgId,
          kind: input.kind,
          festivalKey: input.festivalKey,
          employeeId: input.employeeId,
          title: input.title,
          message: input.message,
          occasionDate: input.occasionDate,
          imageSource: input.imageSource,
          imageUrl: null,
          imageFit: input.imageFit,
          imageAlign: input.imageAlign,
          imageSize: input.imageSize,
          imageZoom: input.imageZoom,
          createdById: auth.userId,
        },
        { transaction },
      );

      let imageUrl: string | null = null;
      if (input.imageSource === 'PROFILE') {
        imageUrl = input.profileAvatarUrl ?? null;
      } else if (input.imageSource === 'UPLOAD' && upload) {
        await CelebrationWishImage.create(
          {
            wishId: created.id,
            contentType: upload.contentType,
            data: upload.data,
            byteSize: upload.data.length,
            checksum: upload.checksum,
          },
          { transaction },
        );
        imageUrl = wishImagePath(created.id, upload.checksum);
      }

      if (imageUrl) await created.update({ imageUrl }, { transaction });

      await this.notifyAndAudit(auth, created, input, transaction);
      return created;
    });

    const full = await CelebrationWish.findByPk(wish.id, {
      include: [{ model: Employee, attributes: PERSON, include: personInclude }],
    });
    return this.present(full!);
  }

  private async notifyAndAudit(
    auth: AuthContext,
    created: CelebrationWish,
    input: {
      kind: WishKind;
      festivalKey: string | null;
      employeeId: string | null;
      title: string;
      message: string;
      occasionDate: string;
      notifyAll: boolean;
      notifyEmployeeIds: string[];
      summary: string;
    },
    transaction: Transaction,
  ) {
    const orgId = auth.organizationId!;
    let userIds: string[] = [];
    if (input.notifyAll) {
      const active = await Employee.findAll({
        where: { organizationId: orgId, status: ['ACTIVE', 'ON_NOTICE'], membershipId: { [Op.ne]: null } },
        attributes: ['id'],
        transaction,
      });
      userIds = [...(await userIdsOf(active.map((e) => e.id), transaction)).values()];
    } else {
      userIds = [...(await userIdsOf(input.notifyEmployeeIds, transaction)).values()];
    }
    for (const userId of userIds) {
      await this.notifications.notify(
        userId,
        {
          organizationId: orgId,
          type: 'engagement.wish',
          title: input.title,
          body: input.message.slice(0, 140),
          link: '/me/engagement?tab=wishes',
        },
        transaction,
      );
    }
    await this.audit.record(
      {
        action: 'engagement.wish_sent',
        entityType: 'CelebrationWish',
        entityId: created.id,
        summary: input.summary,
        metadata: {
          kind: input.kind,
          festivalKey: input.festivalKey,
          employeeId: input.employeeId,
          occasionDate: input.occasionDate,
          imageSource: created.imageSource,
        },
      },
      transaction,
    );
  }

  private present(w: CelebrationWish) {
    const festival = w.festivalKey ? FESTIVAL_CATALOG.find((f) => f.key === w.festivalKey) : null;
    const employee = w.employee ? personCard(w.employee) : null;
    const fallbackEmoji = festival?.emoji ?? (w.kind === 'BIRTHDAY' ? '🎂' : w.kind === 'WORK_ANNIVERSARY' ? '🎉' : '✨');
    const imageUrl =
      w.imageSource === 'PROFILE'
        ? (w.imageUrl || employee?.avatarUrl || null)
        : w.imageSource === 'UPLOAD'
          ? w.imageUrl
          : null;
    return {
      id: w.id,
      kind: w.kind,
      festivalKey: (w.festivalKey as FestivalKey | null) ?? null,
      festivalLabel: festival?.label ?? null,
      emoji: leadingWishEmoji(w.title) || fallbackEmoji,
      title: w.title,
      message: w.message,
      occasionDate: w.occasionDate,
      imageSource: w.imageSource ?? 'NONE',
      imageUrl,
      imageFit: w.imageFit ?? 'COVER',
      imageAlign: w.imageAlign ?? 'CENTER',
      imageSize: w.imageSize ?? 'MD',
      imageZoom: clampZoom(w.imageZoom),
      createdAt: w.createdAt,
      employee,
    };
  }
}

function pickEnum<T extends string>(value: string | undefined, allowed: readonly T[], fallback: T): T {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function clampZoom(value: number | null | undefined): number {
  const n = Math.round(Number(value ?? 100));
  if (!Number.isFinite(n)) return 100;
  return Math.min(250, Math.max(100, n));
}

function personCard(e: Employee) {
  return {
    ...personRef(e)!,
    department: e.department?.name ?? null,
    designation: e.designation?.name ?? null,
    avatarUrl: e.membership?.user?.avatarUrl ?? null,
  };
}

function resolveImageSource(raw: string | undefined, hasFile: boolean, kind: WishKind): WishImageSource {
  if (hasFile) return 'UPLOAD';
  if (raw === 'PROFILE') return kind === 'FESTIVAL' ? 'NONE' : 'PROFILE';
  if (raw === 'UPLOAD') throw AppError.validation([{ field: 'file', message: 'Choose a PNG, JPG or WebP image to upload' }]);
  return 'NONE';
}

/** Keep a single emoji / emoji sequence for the card icon (max 16 code units). */
function sanitizeWishEmoji(raw: string | undefined): string | null {
  const t = raw?.trim();
  if (!t) return null;
  const match = t.match(/^[\p{Extended_Pictographic}\uFE0F\u200D]+/u);
  if (!match?.[0]) return null;
  return match[0].slice(0, 16);
}

function leadingWishEmoji(title: string): string | null {
  return sanitizeWishEmoji(title);
}

export const wishImagePath = (wishId: string, checksum: string) => `/engagement/wishes/${wishId}/image?v=${checksum.slice(0, 16)}`;

async function normalizeWishImage(file: UploadedImage | undefined) {
  if (!file?.buffer?.length) throw AppError.validation([{ field: 'file', message: 'Choose an image to upload' }]);
  if (file.size > WISH_IMAGE_MAX_BYTES) throw AppError.validation([{ field: 'file', message: 'The image must be 5 MB or smaller' }]);
  const sourceType = detectImageType(file.buffer);
  if (!sourceType) {
    throw AppError.validation([{ field: 'file', message: 'Upload a PNG, JPG or WebP image (SVG is not supported for security)' }]);
  }
  try {
    const { data, info } = await sharp(file.buffer, { failOn: 'error', limitInputPixels: 50_000_000 })
      .rotate()
      .resize({ width: WISH_IMAGE_MAX_EDGE, height: WISH_IMAGE_MAX_EDGE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 90, alphaQuality: 100, effort: 4 })
      .toBuffer({ resolveWithObject: true });
    if (data.length > WISH_IMAGE_STORED_MAX) {
      throw AppError.validation([{ field: 'file', message: 'This image is too detailed. Try a simpler PNG or JPG.' }]);
    }
    void info;
    return { data, contentType: 'image/webp' as const, checksum: createHash('sha256').update(data).digest('hex') };
  } catch (e) {
    if (e instanceof AppError) throw e;
    throw AppError.validation([{ field: 'file', message: 'This image could not be read. Try exporting it again as PNG or JPG.' }]);
  }
}

function fillName(templates: readonly string[], name: string) {
  return templates.map((t) => t.replaceAll('{name}', name.split(' ')[0] || name));
}

function fillAnniversary(templates: readonly string[], name: string, years: number) {
  return templates.map((t) =>
    t
      .replaceAll('{name}', name.split(' ')[0] || name)
      .replaceAll('{years}', String(years))
      .replaceAll('{s}', years === 1 ? '' : 's'),
  );
}

function nextOccurrence(isoDate: string, today: string): string {
  const [, m, d] = isoDate.split('-');
  const year = Number(today.slice(0, 4));
  let next = `${year}-${m}-${d}`;
  if (next < today) next = `${year + 1}-${m}-${d}`;
  return next;
}

function yearsBetween(from: string, on: string): number {
  const [fy, fm, fd] = from.split('-').map(Number) as [number, number, number];
  const [oy, om, od] = on.split('-').map(Number) as [number, number, number];
  let years = oy - fy;
  if (om < fm || (om === fm && od < fd)) years -= 1;
  return Math.max(0, years);
}

function addDays(iso: string, days: number): string {
  const dt = new Date(`${iso}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function festivalDate(festival: FestivalEntry, year: number, today: string): string {
  if ('monthDay' in festival && festival.monthDay) {
    const date = `${year}-${festival.monthDay}`;
    return date < today ? `${year + 1}-${festival.monthDay}` : date;
  }
  const byYear = 'datesByYear' in festival ? festival.datesByYear : undefined;
  if (byYear) {
    const thisYear = byYear[year as keyof typeof byYear];
    if (thisYear && thisYear >= today) return thisYear;
    const next = byYear[(year + 1) as keyof typeof byYear];
    if (next) return next;
  }
  return `${year + 1}-01-01`;
}
