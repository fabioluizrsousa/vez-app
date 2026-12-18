import { withSnapshot } from "../_lib/booking-snapshot"
import { db } from "../_lib/prisma"

export async function getBookingById(id: string) {
  const b = await db.booking.findUnique({
    where: { id },
    include: { service: true, professional: true },
  })
  return b && withSnapshot(b)
}

export async function getBookingByCancelToken(token: string) {
  const b = await db.booking.findUnique({
    where: { cancelToken: token },
    include: { service: true, professional: true },
  })
  return b && withSnapshot(b)
}

export async function getBookingByReviewToken(token: string) {
  const b = await db.booking.findUnique({
    where: { reviewToken: token },
    include: { service: true, professional: true },
  })
  return b && withSnapshot(b)
}
