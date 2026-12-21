import database from "infra/database.js";
import password from "models/password.js";
import { ValidationError, NotFoundError } from "infra/errors.js";

async function findOneByUsername(username) {
  const userFound = await runSelectQuery(username);

  return userFound;

  async function runSelectQuery(username) {
    const result = await database.query({
      text: `
        SELECT 
          *
        FROM 
          users
        WHERE 
          LOWER(username) = LOWER($1)
        LIMIT 
          1
        ;`,
      values: [username],
    });
    if (result.rowCount == 0) {
      throw new NotFoundError({
        message: "O username informado não foi encontrado no sistema.",
        action: "Verifique se o username está digitado corretamente.",
      });
    }
    return result.rows[0];
  }
}

async function create(userInputValues) {
  if (
    !userInputValues.username ||
    typeof userInputValues.username !== "string"
  ) {
    throw new ValidationError({
      message: "O username informado é inválido.",
      action: "Utilize um username válido para realizar esta operação.",
    });
  }
  if (!userInputValues.email || typeof userInputValues.email !== "string") {
    throw new ValidationError({
      message: "O email informado é inválido.",
      action: "Utilize um email válido para realizar esta operação.",
    });
  }
  await validateUniqueUsername(userInputValues.username);
  await validateUniqueEmail(userInputValues.email);
  await hashPasswordInObject(userInputValues);
  const newUser = await runInsertQuery(userInputValues);

  return newUser;

  async function runInsertQuery(userInputValues) {
    const result = await database.query({
      text: `
        INSERT INTO 
          users (username, email, password) 
        VALUES 
          ($1, $2, $3)
        RETURNING *
        ;`,
      values: [
        userInputValues.username,
        userInputValues.email,
        userInputValues.password,
      ],
    });
    return result.rows[0];
  }
}

async function update(username, userInputValues) {
  const currentUser = await findOneByUsername(username);

  if (
    "username" in userInputValues &&
    userInputValues.username.toLowerCase() !==
      currentUser.username.toLowerCase()
  ) {
    await validateUniqueUsername(userInputValues.username);
  }
  if (
    "email" in userInputValues &&
    userInputValues.email.toLowerCase() !== currentUser.email.toLowerCase()
  ) {
    await validateUniqueEmail(userInputValues.email);
  }
  if ("password" in userInputValues) {
    await hashPasswordInObject(userInputValues);
  }

  const userWithUpdatedValues = { ...currentUser, ...userInputValues };
  const updatedUser = await runUpdateQuery(userWithUpdatedValues);

  return updatedUser;

  async function runUpdateQuery(userWithUpdatedValues) {
    const result = await database.query({
      text: `
        UPDATE 
          users
        SET 
          username = $2,
          email = $3,
          password = $4,
          updated_at = timezone('utc', now())
        WHERE 
          id = $1
        RETURNING *
        ;`,
      values: [
        userWithUpdatedValues.id,
        userWithUpdatedValues.username,
        userWithUpdatedValues.email,
        userWithUpdatedValues.password,
      ],
    });
    return result.rows[0];
  }
}

async function validateUniqueUsername(username) {
  const result = await database.query({
    text: `
        SELECT 
          username
        FROM 
          users
        WHERE 
          LOWER(username) = LOWER($1)
        LIMIT 
          1
        ;`,
    values: [username],
  });
  if (result.rowCount > 0) {
    throw new ValidationError({
      message: "O username informado já está sendo utilizado.",
      action: "Utilize outro username para realizar esta operação.",
    });
  }
}

async function validateUniqueEmail(email) {
  const result = await database.query({
    text: `
        SELECT 
          email
        FROM 
          users
        WHERE 
          LOWER(email) = LOWER($1)
        LIMIT 
          1
        ;`,
    values: [email],
  });
  if (result.rowCount > 0) {
    throw new ValidationError({
      message: "O email informado já está sendo utilizado.",
      action: "Utilize outro email para realizar esta operação.",
    });
  }
}

async function hashPasswordInObject(userInputValues) {
  const hashedPassword = await password.hash(userInputValues.password);
  userInputValues.password = hashedPassword;
  return userInputValues;
}

const user = {
  create,
  findOneByUsername,
  update,
};

export default user;
