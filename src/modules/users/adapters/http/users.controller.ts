import type { Request, Response } from 'express';
import type { GenericResponse } from '../../../../shared/http/contracts';
import { validate } from '../../../../shared/http/validate';
import { getActor } from '../../../auth/adapters/http/auth.middlewares';
import { createUserSchema } from '../../dtos/create-user.dto';
import { listUsersSchema } from '../../dtos/list-users.dto';
import { updateUserSchema } from '../../dtos/update-user.dto';
import { userIdParamsSchema } from '../../dtos/user-id.dto';
import { toUserResponse, type UserResponseDto } from '../../dtos/user-response.dto';
import type { CreateUserUseCase } from '../../use-cases/create-user.use-case';
import type { DeleteUserUseCase } from '../../use-cases/delete-user.use-case';
import type { GetUserUseCase } from '../../use-cases/get-user.use-case';
import type { ListUsersUseCase } from '../../use-cases/list-users.use-case';
import type { UpdateUserUseCase } from '../../use-cases/update-user.use-case';

export type UsersUseCases = {
  createUser: CreateUserUseCase;
  getUser: GetUserUseCase;
  listUsers: ListUsersUseCase;
  updateUser: UpdateUserUseCase;
  deleteUser: DeleteUserUseCase;
};

/**
 * Translates HTTP into use cases: validates the input, calls the use case and shapes the response.
 * No business rules here. Errors go to the error handler (Express 5 forwards async errors).
 */
export class UsersController {
  constructor(private readonly useCases: UsersUseCases) {}

  create = async (req: Request, res: Response<GenericResponse<UserResponseDto>>) => {
    const data = validate(createUserSchema, req.body);
    const user = await this.useCases.createUser.execute(data);
    res.status(201).json({ entity: toUserResponse(user), message: 'User created' });
  };

  list = async (req: Request, res: Response<GenericResponse<UserResponseDto>>) => {
    const filter = validate(listUsersSchema, req.query);
    const { entities, total } = await this.useCases.listUsers.execute(filter);
    res.json({
      entities: entities.map(toUserResponse),
      total,
      page: filter.page,
      limit: filter.limit,
      message: 'Users found',
    });
  };

  getById = async (req: Request, res: Response<GenericResponse<UserResponseDto>>) => {
    const { id } = validate(userIdParamsSchema, req.params);
    const user = await this.useCases.getUser.execute({ id, actor: getActor(req) });
    res.json({ entity: toUserResponse(user), message: 'User found' });
  };

  update = async (req: Request, res: Response<GenericResponse<UserResponseDto>>) => {
    const { id } = validate(userIdParamsSchema, req.params);
    const changes = validate(updateUserSchema, req.body);
    const user = await this.useCases.updateUser.execute({ id, changes, actor: getActor(req) });
    res.json({ entity: toUserResponse(user), message: 'User updated' });
  };

  remove = async (req: Request, res: Response<GenericResponse<never>>) => {
    const { id } = validate(userIdParamsSchema, req.params);
    await this.useCases.deleteUser.execute(id);
    res.json({ message: 'User deactivated' });
  };
}
