import { Schema, model, Document, Types } from 'mongoose';

export enum BookingStatus {
  CONFIRMED = 0,
  CANCELLED = 1,
  COMPLETED = 2,
}

export interface IBooking extends Document {
  userId: Types.ObjectId;
  hotelId: Types.ObjectId;
  checkInDate: Date;
  numberOfGuests: number;
  status: BookingStatus;
  bookingDate: Date;
  specialRequests?: string;
  createdAt: Date;
  updatedAt: Date;
}

const BookingSchema = new Schema<IBooking>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    hotelId: { type: Schema.Types.ObjectId, ref: 'Hotel', required: true },
    checkInDate: { type: Date, required: true },
    numberOfGuests: { type: Number, required: true, min: 1 },
    status: {
      type: Number,
      enum: [BookingStatus.CONFIRMED, BookingStatus.CANCELLED, BookingStatus.COMPLETED],
      default: BookingStatus.CONFIRMED,
    },
    bookingDate: { type: Date, default: Date.now },
    specialRequests: { type: String, trim: true },
  },
  { timestamps: true }
);

export const Booking = model<IBooking>('Booking', BookingSchema);
