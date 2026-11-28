import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  ValueTransformer,
} from 'typeorm';

/** pg returns bigint as a string; these values all fit in a JS number. */
const bigintToNumber: ValueTransformer = {
  to: (v: number | null) => v,
  from: (v: string | null) => (v === null ? null : Number(v)),
};

@Entity('conversations')
export class ConversationEntity {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column('text') title!: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

@Entity('documents')
export class DocumentEntity {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column('text') filename!: string;
  @Column('text') mime!: string;
  @Column('text') modality!: string;
  @Column('text') scope!: string;
  @Column({ name: 'conversation_id', type: 'uuid', nullable: true })
  conversationId!: string | null;
  @Column('text') status!: string;
  @Column('text') error!: string;
  @Column({
    name: 'duration_ms',
    type: 'bigint',
    nullable: true,
    transformer: bigintToNumber,
  })
  durationMs!: number | null;
  @Column({ name: 'size_bytes', type: 'bigint', transformer: bigintToNumber })
  sizeBytes!: number;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

@Entity('messages')
export class MessageEntity {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'conversation_id', type: 'uuid' }) conversationId!: string;
  @Column('text') role!: string;
  @Column('text') content!: string;
  @Column('jsonb') citations!: unknown;
  @Column({ name: 'prompt_tokens', type: 'int' }) promptTokens!: number;
  @Column({ name: 'completion_tokens', type: 'int' }) completionTokens!: number;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

// Chunks have no entity: their vector and tsvector columns are handled in raw SQL
// (see chunks/chunks.repository.ts).
