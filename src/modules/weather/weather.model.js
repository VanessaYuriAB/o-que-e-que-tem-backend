import mongoose from 'mongoose';

const weatherSchema = new mongoose.Schema(
  /* Campos */

  {
    code: {
      type: Number,
      required: true,
      trim: true,
    },

    maximum: {
      type: Number,
      required: true,
      trim: true,
    },

    minimum: {
      type: Number,
      required: true,
      trim: true,
    },
  },

  /* Opções */

  {
    timestamps: true,
    // Cria 'createdAt' e 'updatedAt' automaticamente
  },
);

export default mongoose.model('Weather', weatherSchema);
