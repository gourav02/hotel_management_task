import { Schema, model, Document, Types } from 'mongoose';

export interface IHotel extends Document {
  name: string;
  location: string;
  cityId: Types.ObjectId;
  stateId: Types.ObjectId;
  rating: number;
  amenities: string[];
  pricePerNight: number;
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const HotelSchema = new Schema<IHotel>(
  {
    name: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    cityId: { type: Schema.Types.ObjectId, ref: 'City', required: true },
    stateId: { type: Schema.Types.ObjectId, ref: 'State', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    amenities: [{ type: String }],
    pricePerNight: { type: Number, required: true, min: 0 },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Hotel = model<IHotel>('Hotel', HotelSchema);
