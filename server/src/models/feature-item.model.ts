import { Schema, model, type InferSchemaType } from 'mongoose';
const featureItemSchema = new Schema({ coupleId:{type:Schema.Types.ObjectId,ref:'Couple',required:true,index:true}, createdBy:{type:Schema.Types.ObjectId,ref:'User',required:true}, type:{type:String,required:true,index:true}, title:{type:String,required:true,trim:true,maxlength:160}, payload:{type:Schema.Types.Mixed,default:{}}, visibility:{type:String,enum:['private','shared'],default:'shared'}, unlockAt:{type:Date,default:null} },{timestamps:true});
featureItemSchema.index({coupleId:1,type:1,createdAt:-1});
export type FeatureItem=InferSchemaType<typeof featureItemSchema>;
export const FeatureItemModel=model('FeatureItem',featureItemSchema);
