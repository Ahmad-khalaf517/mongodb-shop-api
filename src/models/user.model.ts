import mongoose, { type HydratedDocument, type Model } from 'mongoose'
import bcrypt from 'bcryptjs' // pure-JS version of bcrypt: no native build step on Windows

export interface IUser {
  name: string
  email: string
  password: string
  createdAt: Date
  updatedAt: Date
}

interface IUserMethods {
  checkPassword(plain: string): Promise<boolean>
}

type UserModel = Model<IUser, {}, IUserMethods>
export type UserDoc = HydratedDocument<IUser, IUserMethods>

const userSchema = new mongoose.Schema<IUser, UserModel, IUserMethods>(
  {
    name: { type: String, required: true, trim: true },
    // unique: true builds a unique INDEX (not a validator) → duplicates fail with error code 11000
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 8 },
  },
  {
    timestamps: true,
    // Never send the password hash back in API responses
    toJSON: {
      transform(_doc, ret) {
        delete (ret as Partial<IUser>).password
        return ret
      },
    },
  }
)

// Mongoose 9: pre hooks are async functions with no next(). Throw to stop the save.
// Note: runs on save() and create(), NOT on insertMany() or update queries.
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return
  this.password = await bcrypt.hash(this.password, 10)
})

// An instance method: user.checkPassword('plain text') → true / false
userSchema.methods.checkPassword = function (plain: string) {
  return bcrypt.compare(plain, this.password)
}

export const User = mongoose.model<IUser, UserModel>('User', userSchema)
