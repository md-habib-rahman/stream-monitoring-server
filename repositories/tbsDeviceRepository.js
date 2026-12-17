const prisma = require("../config/prisma");
const {
  decryptCredentials,
  encryptCredentials,
} = require("../services/tbs/credentials");

const PUBLIC_SELECT = {
  id: true,
  name: true,
  host: true,
  is_active: true,
  created_at: true,
  updated_at: true,
};

async function listDevices() {
  return prisma.tbs_devices.findMany({
    select: PUBLIC_SELECT,
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
}

async function getDevice(id) {
  return prisma.tbs_devices.findUnique({
    where: { id },
    select: PUBLIC_SELECT,
  });
}

async function listActiveDevicesWithCredentials() {
  const devices = await prisma.tbs_devices.findMany({
    where: { is_active: true },
    select: {
      id: true,
      name: true,
      host: true,
      credentials_ciphertext: true,
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });

  return devices.map(({ credentials_ciphertext, ...device }) => ({
    ...device,
    ...decryptCredentials(credentials_ciphertext),
  }));
}

async function createDevice(device) {
  const credentialsCiphertext = encryptCredentials({
    username: device.username,
    password: device.password,
  });
  return prisma.tbs_devices.create({
    data: {
      id: device.id,
      name: device.name,
      host: device.host,
      credentials_ciphertext: credentialsCiphertext,
      is_active: device.is_active,
    },
    select: PUBLIC_SELECT,
  });
}

async function updateDevice(id, device) {
  const hasUsername = device.username !== undefined;
  const hasPassword = device.password !== undefined;
  if (hasUsername !== hasPassword) {
    throw new Error("TBS username and password must be updated together");
  }

  const data = {
    ...(device.name !== undefined ? { name: device.name } : {}),
    ...(device.host !== undefined ? { host: device.host } : {}),
    ...(device.is_active !== undefined ? { is_active: device.is_active } : {}),
    ...(hasUsername
      ? {
          credentials_ciphertext: encryptCredentials({
            username: device.username,
            password: device.password,
          }),
        }
      : {}),
    updated_at: new Date(),
  };

  try {
    return await prisma.tbs_devices.update({
      where: { id },
      data,
      select: PUBLIC_SELECT,
    });
  } catch (error) {
    if (error?.code === "P2025") return null;
    throw error;
  }
}

async function deleteDevice(id) {
  return prisma.$transaction(async (transaction) => {
    const device = await transaction.tbs_devices.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!device) return false;

    await transaction.channel_tbs_mappings.deleteMany({
      where: { tbs_device_id: id },
    });
    await transaction.tbs_devices.delete({ where: { id } });
    return true;
  });
}

module.exports = {
  listDevices,
  getDevice,
  listActiveDevicesWithCredentials,
  createDevice,
  updateDevice,
  deleteDevice,
};
