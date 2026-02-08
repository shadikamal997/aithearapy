-- CreateTable
CREATE TABLE "topic_categories" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "topic_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "topics" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "category_id" UUID NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "therapist_topics" (
    "therapist_id" UUID NOT NULL,
    "topic_id" UUID NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "therapist_topics_pkey" PRIMARY KEY ("therapist_id","topic_id")
);

-- CreateTable
CREATE TABLE "rooms" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "max_patients" INTEGER,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "room_topics" (
    "room_id" UUID NOT NULL,
    "topic_id" UUID NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "room_topics_pkey" PRIMARY KEY ("room_id","topic_id")
);

-- CreateTable
CREATE TABLE "session_intents" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_intents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_intent_topics" (
    "intent_id" UUID NOT NULL,
    "topic_id" UUID NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_intent_topics_pkey" PRIMARY KEY ("intent_id","topic_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "topic_categories_name_key" ON "topic_categories"("name");

-- CreateIndex
CREATE INDEX "topic_categories_is_active_idx" ON "topic_categories"("is_active");

-- CreateIndex
CREATE INDEX "topics_category_id_idx" ON "topics"("category_id");

-- CreateIndex
CREATE INDEX "topics_is_active_idx" ON "topics"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "topics_name_category_id_key" ON "topics"("name", "category_id");

-- CreateIndex
CREATE INDEX "therapist_topics_therapist_id_idx" ON "therapist_topics"("therapist_id");

-- CreateIndex
CREATE INDEX "therapist_topics_topic_id_idx" ON "therapist_topics"("topic_id");

-- CreateIndex
CREATE INDEX "rooms_is_active_idx" ON "rooms"("is_active");

-- CreateIndex
CREATE INDEX "room_topics_room_id_idx" ON "room_topics"("room_id");

-- CreateIndex
CREATE INDEX "room_topics_topic_id_idx" ON "room_topics"("topic_id");

-- CreateIndex
CREATE INDEX "session_intents_session_id_idx" ON "session_intents"("session_id");

-- CreateIndex
CREATE INDEX "session_intents_patient_id_idx" ON "session_intents"("patient_id");

-- CreateIndex
CREATE INDEX "session_intent_topics_intent_id_idx" ON "session_intent_topics"("intent_id");

-- CreateIndex
CREATE INDEX "session_intent_topics_topic_id_idx" ON "session_intent_topics"("topic_id");

-- AddForeignKey
ALTER TABLE "topics" ADD CONSTRAINT "topics_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "topic_categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapist_topics" ADD CONSTRAINT "therapist_topics_therapist_id_fkey" FOREIGN KEY ("therapist_id") REFERENCES "therapist_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapist_topics" ADD CONSTRAINT "therapist_topics_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room_topics" ADD CONSTRAINT "room_topics_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room_topics" ADD CONSTRAINT "room_topics_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_intents" ADD CONSTRAINT "session_intents_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_intents" ADD CONSTRAINT "session_intents_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_intent_topics" ADD CONSTRAINT "session_intent_topics_intent_id_fkey" FOREIGN KEY ("intent_id") REFERENCES "session_intents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_intent_topics" ADD CONSTRAINT "session_intent_topics_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;
