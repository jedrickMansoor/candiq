import mongoose from "mongoose";
import Activity from "../models/activity.model.js";

function create(data) {
  return Activity.create(data);
}

function findAll({ filter, skip, limit }) {
  return Activity.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean();
}

function countAll(filter) {
  return Activity.countDocuments(filter);
}

function deleteById(id) {
  return Activity.findByIdAndDelete(id);
}

function deleteAll() {
  return Activity.deleteMany({});
}

export { create, findAll, countAll, deleteById, deleteAll };
