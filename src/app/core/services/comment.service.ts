import { UserSummaryDto } from './user.service';

export interface Comment {
  id: number;
  body: string;
  createdBy: UserSummaryDto;
  createdById: number;
  createdDate: Date;

  updatedBy: UserSummaryDto;
  updatedById: number;
  updatedDate: Date;
}

export interface AddCommentDto {
  body: string;
}
