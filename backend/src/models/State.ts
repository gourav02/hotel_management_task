import { Schema, model, Document } from 'mongoose';

export interface IState extends Document {
  name: string;
}

const StateSchema = new Schema<IState>({ name: { type: String, required: true, trim: true } });

export const State = model<IState>('State', StateSchema);
