import { Schema, model, Document, Types } from 'mongoose';

export interface ICity extends Document {
  name: string;
  stateId?: Types.ObjectId;
}

const CitySchema = new Schema<ICity>({
  name: { type: String, required: true, trim: true },
  stateId: { type: Schema.Types.ObjectId, ref: 'State' },
}, { timestamps: true });

export const City = model<ICity>('City', CitySchema);
