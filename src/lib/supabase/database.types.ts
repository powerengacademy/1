// Generated from the live Supabase schema by schema introspection.
// Regenerate canonically with: supabase gen types typescript --project-id <ref>
// (requires a Supabase access token) or --db-url <url> (requires Docker).

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      ai_usage: {
        Row: {
          id: string;
          user_id: string;
          session_id: string | null;
          model: string | null;
          input_tokens: number;
          output_tokens: number;
          cost_usd: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          session_id?: string | null;
          model?: string | null;
          input_tokens?: number;
          output_tokens?: number;
          cost_usd?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          session_id?: string | null;
          model?: string | null;
          input_tokens?: number;
          output_tokens?: number;
          cost_usd?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_usage_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "tutor_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_usage_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      attempts: {
        Row: {
          id: string;
          user_id: string;
          question_id: string;
          exam_attempt_id: string | null;
          tutor_session_id: string | null;
          context: Database["public"]["Enums"]["attempt_context"];
          selected_index: number | null;
          is_correct: boolean;
          time_ms: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          question_id: string;
          exam_attempt_id?: string | null;
          tutor_session_id?: string | null;
          context: Database["public"]["Enums"]["attempt_context"];
          selected_index?: number | null;
          is_correct: boolean;
          time_ms?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          question_id?: string;
          exam_attempt_id?: string | null;
          tutor_session_id?: string | null;
          context?: Database["public"]["Enums"]["attempt_context"];
          selected_index?: number | null;
          is_correct?: boolean;
          time_ms?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attempts_exam_attempt_id_fkey";
            columns: ["exam_attempt_id"];
            isOneToOne: false;
            referencedRelation: "exam_attempts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attempts_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attempts_tutor_session_fk";
            columns: ["tutor_session_id"];
            isOneToOne: false;
            referencedRelation: "tutor_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attempts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      billing_customers: {
        Row: {
          user_id: string;
          stripe_customer_id: string | null;
          created_at: string;
        };
        Insert: {
          user_id: string;
          stripe_customer_id?: string | null;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          stripe_customer_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "billing_customers_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      courses: {
        Row: {
          id: string;
          slug: string;
          class_level: Database["public"]["Enums"]["class_level"];
          title: string;
          subtitle: string | null;
          description: string | null;
          exam_question_count: number | null;
          pass_mark: number;
          est_study_hours: number | null;
          sort_order: number;
          status: Database["public"]["Enums"]["content_status"];
          locale: Database["public"]["Enums"]["locale"];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          class_level: Database["public"]["Enums"]["class_level"];
          title: string;
          subtitle?: string | null;
          description?: string | null;
          exam_question_count?: number | null;
          pass_mark?: number;
          est_study_hours?: number | null;
          sort_order?: number;
          status?: Database["public"]["Enums"]["content_status"];
          locale?: Database["public"]["Enums"]["locale"];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          class_level?: Database["public"]["Enums"]["class_level"];
          title?: string;
          subtitle?: string | null;
          description?: string | null;
          exam_question_count?: number | null;
          pass_mark?: number;
          est_study_hours?: number | null;
          sort_order?: number;
          status?: Database["public"]["Enums"]["content_status"];
          locale?: Database["public"]["Enums"]["locale"];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      email_subscribers: {
        Row: {
          id: string;
          email: string;
          user_id: string | null;
          source: string | null;
          locale: Database["public"]["Enums"]["locale"];
          status: Database["public"]["Enums"]["email_status"];
          tags: string[];
          confirmed_at: string | null;
          target_class: Database["public"]["Enums"]["class_level"] | null;
          diagnostic_readiness: number | null;
          target_date: string | null;
          study_pace: string | null;
          persona: string | null;
          stopped_at: string | null;
          consent: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          email: string;
          user_id?: string | null;
          source?: string | null;
          locale?: Database["public"]["Enums"]["locale"];
          status?: Database["public"]["Enums"]["email_status"];
          tags?: string[];
          confirmed_at?: string | null;
          target_class?: Database["public"]["Enums"]["class_level"] | null;
          diagnostic_readiness?: number | null;
          target_date?: string | null;
          study_pace?: string | null;
          persona?: string | null;
          stopped_at?: string | null;
          consent?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          user_id?: string | null;
          source?: string | null;
          locale?: Database["public"]["Enums"]["locale"];
          status?: Database["public"]["Enums"]["email_status"];
          tags?: string[];
          confirmed_at?: string | null;
          target_class?: Database["public"]["Enums"]["class_level"] | null;
          diagnostic_readiness?: number | null;
          target_date?: string | null;
          study_pace?: string | null;
          persona?: string | null;
          stopped_at?: string | null;
          consent?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "email_subscribers_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      analytics_events: {
        Row: {
          id: string;
          user_id: string | null;
          anon_id: string | null;
          event: string;
          props: Json;
          path: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          anon_id?: string | null;
          event: string;
          props?: Json;
          path?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          anon_id?: string | null;
          event?: string;
          props?: Json;
          path?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "analytics_events_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      account_flags: {
        Row: {
          id: string;
          user_id: string;
          type: string;
          severity: string;
          detail: Json;
          created_at: string;
          resolved_at: string | null;
          resolved_by: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: string;
          severity: string;
          detail?: Json;
          created_at?: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          type?: string;
          severity?: string;
          detail?: Json;
          created_at?: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
        };
        Relationships: [];
      };
      site_settings: {
        Row: {
          id: boolean;
          public_access: boolean;
          maintenance_message: string | null;
          bypass_password_hash: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          id?: boolean;
          public_access?: boolean;
          maintenance_message?: string | null;
          bypass_password_hash?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          id?: boolean;
          public_access?: boolean;
          maintenance_message?: string | null;
          bypass_password_hash?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      user_sessions: {
        Row: {
          id: string;
          user_id: string;
          device_hash: string;
          ip: string | null;
          country: string | null;
          region: string | null;
          user_agent: string | null;
          created_at: string;
          last_seen_at: string;
          revoked: boolean;
        };
        Insert: {
          id?: string;
          user_id: string;
          device_hash: string;
          ip?: string | null;
          country?: string | null;
          region?: string | null;
          user_agent?: string | null;
          created_at?: string;
          last_seen_at?: string;
          revoked?: boolean;
        };
        Update: {
          id?: string;
          user_id?: string;
          device_hash?: string;
          ip?: string | null;
          country?: string | null;
          region?: string | null;
          user_agent?: string | null;
          created_at?: string;
          last_seen_at?: string;
          revoked?: boolean;
        };
        Relationships: [];
      };
      enrollments: {
        Row: {
          id: string;
          user_id: string;
          course_id: string;
          paper_id: string | null;
          source: Database["public"]["Enums"]["enrollment_source"];
          active: boolean;
          granted_at: string;
          expires_at: string | null;
          pass_guarantee_until: string | null;
          stripe_payment_id: string | null;
          last_event_at: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          course_id: string;
          paper_id?: string | null;
          source: Database["public"]["Enums"]["enrollment_source"];
          active?: boolean;
          granted_at?: string;
          expires_at?: string | null;
          pass_guarantee_until?: string | null;
          stripe_payment_id?: string | null;
          last_event_at?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          course_id?: string;
          paper_id?: string | null;
          source?: Database["public"]["Enums"]["enrollment_source"];
          active?: boolean;
          granted_at?: string;
          expires_at?: string | null;
          pass_guarantee_until?: string | null;
          stripe_payment_id?: string | null;
          last_event_at?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "enrollments_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "enrollments_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      exam_attempts: {
        Row: {
          id: string;
          user_id: string;
          course_id: string;
          paper_id: string | null;
          status: Database["public"]["Enums"]["exam_attempt_status"];
          total_questions: number;
          correct_count: number;
          score: number | null;
          pass_mark: number;
          passed: boolean | null;
          duration_seconds: number | null;
          answers: Json;
          breakdown: Json;
          started_at: string;
          submitted_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          course_id: string;
          paper_id?: string | null;
          status?: Database["public"]["Enums"]["exam_attempt_status"];
          total_questions?: number;
          correct_count?: number;
          score?: number | null;
          pass_mark?: number;
          passed?: boolean | null;
          duration_seconds?: number | null;
          answers?: Json;
          breakdown?: Json;
          started_at?: string;
          submitted_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          course_id?: string;
          paper_id?: string | null;
          status?: Database["public"]["Enums"]["exam_attempt_status"];
          total_questions?: number;
          correct_count?: number;
          score?: number | null;
          pass_mark?: number;
          passed?: boolean | null;
          duration_seconds?: number | null;
          answers?: Json;
          breakdown?: Json;
          started_at?: string;
          submitted_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exam_attempts_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_attempts_paper_id_fkey";
            columns: ["paper_id"];
            isOneToOne: false;
            referencedRelation: "papers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_attempts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      kb_chunks: {
        Row: {
          id: string;
          source_type: Database["public"]["Enums"]["kb_source_type"];
          source_id: string | null;
          course_id: string | null;
          topic_id: string | null;
          class_level: Database["public"]["Enums"]["class_level"] | null;
          title: string | null;
          content: string;
          token_count: number | null;
          embedding: string | null;
          metadata: Json;
          checksum: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          source_type: Database["public"]["Enums"]["kb_source_type"];
          source_id?: string | null;
          course_id?: string | null;
          topic_id?: string | null;
          class_level?: Database["public"]["Enums"]["class_level"] | null;
          title?: string | null;
          content: string;
          token_count?: number | null;
          embedding?: string | null;
          metadata?: Json;
          checksum?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          source_type?: Database["public"]["Enums"]["kb_source_type"];
          source_id?: string | null;
          course_id?: string | null;
          topic_id?: string | null;
          class_level?: Database["public"]["Enums"]["class_level"] | null;
          title?: string | null;
          content?: string;
          token_count?: number | null;
          embedding?: string | null;
          metadata?: Json;
          checksum?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "kb_chunks_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "kb_chunks_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
        ];
      };
      learner_models: {
        Row: {
          id: string;
          user_id: string;
          misconceptions: Json;
          error_patterns: Json;
          strengths: Json;
          pace: string | null;
          affect: string | null;
          summary: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          misconceptions?: Json;
          error_patterns?: Json;
          strengths?: Json;
          pace?: string | null;
          affect?: string | null;
          summary?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          misconceptions?: Json;
          error_patterns?: Json;
          strengths?: Json;
          pace?: string | null;
          affect?: string | null;
          summary?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "learner_models_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      lesson_progress: {
        Row: {
          id: string;
          user_id: string;
          topic_id: string;
          lesson_id: string | null;
          phase: string;
          step_index: number;
          practice_index: number;
          mastery_index: number;
          mastery_correct: number;
          lesson_correct: number;
          lesson_answered: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          topic_id: string;
          lesson_id?: string | null;
          phase: string;
          step_index?: number;
          practice_index?: number;
          mastery_index?: number;
          mastery_correct?: number;
          lesson_correct?: number;
          lesson_answered?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          topic_id?: string;
          lesson_id?: string | null;
          phase?: string;
          step_index?: number;
          practice_index?: number;
          mastery_index?: number;
          mastery_correct?: number;
          lesson_correct?: number;
          lesson_answered?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lesson_progress_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey";
            columns: ["lesson_id"];
            isOneToOne: false;
            referencedRelation: "lessons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lesson_progress_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      lessons: {
        Row: {
          id: string;
          topic_id: string;
          slug: string;
          title: string;
          summary: string | null;
          body: string | null;
          est_minutes: number | null;
          sort_order: number;
          status: Database["public"]["Enums"]["content_status"];
          locale: Database["public"]["Enums"]["locale"];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          topic_id: string;
          slug: string;
          title: string;
          summary?: string | null;
          body?: string | null;
          est_minutes?: number | null;
          sort_order?: number;
          status?: Database["public"]["Enums"]["content_status"];
          locale?: Database["public"]["Enums"]["locale"];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          topic_id?: string;
          slug?: string;
          title?: string;
          summary?: string | null;
          body?: string | null;
          est_minutes?: number | null;
          sort_order?: number;
          status?: Database["public"]["Enums"]["content_status"];
          locale?: Database["public"]["Enums"]["locale"];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lessons_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
        ];
      };
      mastery: {
        Row: {
          id: string;
          user_id: string;
          topic_id: string;
          score: number;
          attempts_count: number;
          last_practiced_at: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          topic_id: string;
          score?: number;
          attempts_count?: number;
          last_practiced_at?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          topic_id?: string;
          score?: number;
          attempts_count?: number;
          last_practiced_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "mastery_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "mastery_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      org_members: {
        Row: {
          id: string;
          organization_id: string;
          user_id: string | null;
          invited_email: string | null;
          role: Database["public"]["Enums"]["member_role"];
          status: Database["public"]["Enums"]["org_member_status"];
          joined_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          user_id?: string | null;
          invited_email?: string | null;
          role?: Database["public"]["Enums"]["member_role"];
          status?: Database["public"]["Enums"]["org_member_status"];
          joined_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          user_id?: string | null;
          invited_email?: string | null;
          role?: Database["public"]["Enums"]["member_role"];
          status?: Database["public"]["Enums"]["org_member_status"];
          joined_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "org_members_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "org_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      organizations: {
        Row: {
          id: string;
          name: string;
          slug: string;
          owner_id: string;
          billing_email: string | null;
          stripe_customer_id: string | null;
          seats_total: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          owner_id: string;
          billing_email?: string | null;
          stripe_customer_id?: string | null;
          seats_total?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          owner_id?: string;
          billing_email?: string | null;
          stripe_customer_id?: string | null;
          seats_total?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "organizations_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      papers: {
        Row: {
          id: string;
          course_id: string;
          code: string;
          title: string;
          description: string | null;
          exam_weight: number | null;
          question_count: number | null;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          course_id: string;
          code: string;
          title: string;
          description?: string | null;
          exam_weight?: number | null;
          question_count?: number | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          course_id?: string;
          code?: string;
          title?: string;
          description?: string | null;
          exam_weight?: number | null;
          question_count?: number | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "papers_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
        ];
      };
      pass_reports: {
        Row: {
          id: string;
          user_id: string;
          course_id: string | null;
          class_level: Database["public"]["Enums"]["class_level"];
          exam_date: string | null;
          passed: boolean;
          score: number | null;
          jurisdiction: string | null;
          verified: boolean;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          course_id?: string | null;
          class_level: Database["public"]["Enums"]["class_level"];
          exam_date?: string | null;
          passed: boolean;
          score?: number | null;
          jurisdiction?: string | null;
          verified?: boolean;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          course_id?: string | null;
          class_level?: Database["public"]["Enums"]["class_level"];
          exam_date?: string | null;
          passed?: boolean;
          score?: number | null;
          jurisdiction?: string | null;
          verified?: boolean;
          notes?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pass_reports_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pass_reports_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          display_name: string | null;
          avatar_url: string | null;
          locale: Database["public"]["Enums"]["locale"];
          role: Database["public"]["Enums"]["user_role"];
          target_class: Database["public"]["Enums"]["class_level"] | null;
          target_paper: string | null;
          exam_date: string | null;
          goal: string | null;
          onboarded_at: string | null;
          first_name: string | null;
          persona: string | null;
          study_pace: string | null;
          first_lesson_begun: boolean;
          motivator_moments_shown: Json;
          last_seen_at: string | null;
          timezone: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          display_name?: string | null;
          avatar_url?: string | null;
          locale?: Database["public"]["Enums"]["locale"];
          role?: Database["public"]["Enums"]["user_role"];
          target_class?: Database["public"]["Enums"]["class_level"] | null;
          target_paper?: string | null;
          exam_date?: string | null;
          goal?: string | null;
          onboarded_at?: string | null;
          first_name?: string | null;
          persona?: string | null;
          study_pace?: string | null;
          first_lesson_begun?: boolean;
          motivator_moments_shown?: Json;
          last_seen_at?: string | null;
          timezone?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string | null;
          display_name?: string | null;
          avatar_url?: string | null;
          locale?: Database["public"]["Enums"]["locale"];
          role?: Database["public"]["Enums"]["user_role"];
          target_class?: Database["public"]["Enums"]["class_level"] | null;
          target_paper?: string | null;
          exam_date?: string | null;
          goal?: string | null;
          onboarded_at?: string | null;
          first_name?: string | null;
          persona?: string | null;
          study_pace?: string | null;
          first_lesson_begun?: boolean;
          motivator_moments_shown?: Json;
          last_seen_at?: string | null;
          timezone?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      question_drafts: {
        Row: {
          id: string;
          question_id: string | null;
          topic_id: string | null;
          course_id: string | null;
          class_level: Database["public"]["Enums"]["class_level"] | null;
          stem: string;
          options: Json;
          answer_index: number | null;
          explanation: string | null;
          difficulty: Database["public"]["Enums"]["difficulty"] | null;
          tags: string[];
          review_status: Database["public"]["Enums"]["review_status"];
          reviewer_id: string | null;
          reviewer_notes: string | null;
          author_id: string | null;
          ai_generated: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          question_id?: string | null;
          topic_id?: string | null;
          course_id?: string | null;
          class_level?: Database["public"]["Enums"]["class_level"] | null;
          stem: string;
          options?: Json;
          answer_index?: number | null;
          explanation?: string | null;
          difficulty?: Database["public"]["Enums"]["difficulty"] | null;
          tags?: string[];
          review_status?: Database["public"]["Enums"]["review_status"];
          reviewer_id?: string | null;
          reviewer_notes?: string | null;
          author_id?: string | null;
          ai_generated?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          question_id?: string | null;
          topic_id?: string | null;
          course_id?: string | null;
          class_level?: Database["public"]["Enums"]["class_level"] | null;
          stem?: string;
          options?: Json;
          answer_index?: number | null;
          explanation?: string | null;
          difficulty?: Database["public"]["Enums"]["difficulty"] | null;
          tags?: string[];
          review_status?: Database["public"]["Enums"]["review_status"];
          reviewer_id?: string | null;
          reviewer_notes?: string | null;
          author_id?: string | null;
          ai_generated?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "question_drafts_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "question_drafts_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "question_drafts_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "question_drafts_reviewer_id_fkey";
            columns: ["reviewer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "question_drafts_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
        ];
      };
      questions: {
        Row: {
          id: string;
          topic_id: string;
          course_id: string;
          class_level: Database["public"]["Enums"]["class_level"];
          stem: string;
          options: Json;
          answer_index: number;
          explanation: string;
          difficulty: Database["public"]["Enums"]["difficulty"];
          difficulty_value: number;
          tags: string[];
          verification_status: Database["public"]["Enums"]["verification_status"];
          verified_by: string | null;
          verified_at: string | null;
          author_id: string | null;
          status: Database["public"]["Enums"]["content_status"];
          locale: Database["public"]["Enums"]["locale"];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          topic_id: string;
          course_id: string;
          class_level: Database["public"]["Enums"]["class_level"];
          stem: string;
          options: Json;
          answer_index: number;
          explanation: string;
          difficulty?: Database["public"]["Enums"]["difficulty"];
          difficulty_value?: number;
          tags?: string[];
          verification_status?: Database["public"]["Enums"]["verification_status"];
          verified_by?: string | null;
          verified_at?: string | null;
          author_id?: string | null;
          status?: Database["public"]["Enums"]["content_status"];
          locale?: Database["public"]["Enums"]["locale"];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          topic_id?: string;
          course_id?: string;
          class_level?: Database["public"]["Enums"]["class_level"];
          stem?: string;
          options?: Json;
          answer_index?: number;
          explanation?: string;
          difficulty?: Database["public"]["Enums"]["difficulty"];
          difficulty_value?: number;
          tags?: string[];
          verification_status?: Database["public"]["Enums"]["verification_status"];
          verified_by?: string | null;
          verified_at?: string | null;
          author_id?: string | null;
          status?: Database["public"]["Enums"]["content_status"];
          locale?: Database["public"]["Enums"]["locale"];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "questions_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "questions_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "questions_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "questions_verified_by_fkey";
            columns: ["verified_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      readiness_snapshots: {
        // Hand-added for migration 0040 (audit C2e). NOTE: this file has drifted
        // from a clean `supabase gen types` run for a while; regenerate when the
        // toolchain is wired. Until then this block mirrors the migration exactly.
        Row: {
          user_id: string;
          day: string;
          score: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          day: string;
          score: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          day?: string;
          score?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "readiness_snapshots_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      coach_progress: {
        // Hand-added for migration 0041 (new learner app). Mirrors the migration exactly.
        Row: {
          user_id: string;
          paper_id: string;
          data: Json;
          version: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          paper_id: string;
          data: Json;
          version?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          paper_id?: string;
          data?: Json;
          version?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "coach_progress_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      referrals: {
        Row: {
          id: string;
          referrer_id: string;
          code: string;
          referred_email: string | null;
          referred_user_id: string | null;
          status: Database["public"]["Enums"]["referral_status"];
          reward_granted: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          referrer_id: string;
          code: string;
          referred_email?: string | null;
          referred_user_id?: string | null;
          status?: Database["public"]["Enums"]["referral_status"];
          reward_granted?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          referrer_id?: string;
          code?: string;
          referred_email?: string | null;
          referred_user_id?: string | null;
          status?: Database["public"]["Enums"]["referral_status"];
          reward_granted?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "referrals_referred_user_id_fkey";
            columns: ["referred_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "referrals_referrer_id_fkey";
            columns: ["referrer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      seats: {
        Row: {
          id: string;
          organization_id: string;
          assigned_to: string | null;
          status: Database["public"]["Enums"]["seat_status"];
          assigned_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          assigned_to?: string | null;
          status?: Database["public"]["Enums"]["seat_status"];
          assigned_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          assigned_to?: string | null;
          status?: Database["public"]["Enums"]["seat_status"];
          assigned_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "seats_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "seats_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      srs_cards: {
        Row: {
          id: string;
          user_id: string;
          question_id: string;
          ease: number;
          interval_days: number;
          due_date: string;
          reps: number;
          lapses: number;
          last_grade: number | null;
          last_reviewed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          question_id: string;
          ease?: number;
          interval_days?: number;
          due_date?: string;
          reps?: number;
          lapses?: number;
          last_grade?: number | null;
          last_reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          question_id?: string;
          ease?: number;
          interval_days?: number;
          due_date?: string;
          reps?: number;
          lapses?: number;
          last_grade?: number | null;
          last_reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "srs_cards_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "srs_cards_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      study_days: {
        Row: {
          id: string;
          user_id: string;
          day: string;
          minutes: number;
          questions_answered: number;
          xp: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          day: string;
          minutes?: number;
          questions_answered?: number;
          xp?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          day?: string;
          minutes?: number;
          questions_answered?: number;
          xp?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "study_days_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      subscriptions: {
        Row: {
          id: string;
          user_id: string;
          tier: Database["public"]["Enums"]["subscription_tier"];
          status: Database["public"]["Enums"]["subscription_status"];
          stripe_customer_id: string | null;
          stripe_subscription_id: string | null;
          price_id: string | null;
          current_period_end: string | null;
          cancel_at_period_end: boolean;
          course_id: string | null;
          paper_id: string | null;
          last_event_at: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          tier: Database["public"]["Enums"]["subscription_tier"];
          status: Database["public"]["Enums"]["subscription_status"];
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          price_id?: string | null;
          current_period_end?: string | null;
          cancel_at_period_end?: boolean;
          course_id?: string | null;
          paper_id?: string | null;
          last_event_at?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          tier?: Database["public"]["Enums"]["subscription_tier"];
          status?: Database["public"]["Enums"]["subscription_status"];
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          price_id?: string | null;
          current_period_end?: string | null;
          cancel_at_period_end?: boolean;
          course_id?: string | null;
          paper_id?: string | null;
          last_event_at?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subscriptions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      topics: {
        Row: {
          id: string;
          course_id: string;
          paper_id: string | null;
          parent_topic_id: string | null;
          slug: string;
          title: string;
          description: string | null;
          weight: number | null;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          course_id: string;
          paper_id?: string | null;
          parent_topic_id?: string | null;
          slug: string;
          title: string;
          description?: string | null;
          weight?: number | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          course_id?: string;
          paper_id?: string | null;
          parent_topic_id?: string | null;
          slug?: string;
          title?: string;
          description?: string | null;
          weight?: number | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "topics_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "topics_paper_id_fkey";
            columns: ["paper_id"];
            isOneToOne: false;
            referencedRelation: "papers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "topics_parent_topic_id_fkey";
            columns: ["parent_topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
        ];
      };
      tutor_messages: {
        Row: {
          id: string;
          session_id: string;
          role: Database["public"]["Enums"]["tutor_role"];
          content: string;
          assessment: Database["public"]["Enums"]["tutor_assessment"] | null;
          tokens: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          role: Database["public"]["Enums"]["tutor_role"];
          content: string;
          assessment?: Database["public"]["Enums"]["tutor_assessment"] | null;
          tokens?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string;
          role?: Database["public"]["Enums"]["tutor_role"];
          content?: string;
          assessment?: Database["public"]["Enums"]["tutor_assessment"] | null;
          tokens?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tutor_messages_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "tutor_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      tutor_sessions: {
        Row: {
          id: string;
          user_id: string;
          course_id: string | null;
          topic_id: string | null;
          mode: Database["public"]["Enums"]["tutor_mode"];
          title: string | null;
          message_count: number;
          tokens_used: number;
          started_at: string;
          ended_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          course_id?: string | null;
          topic_id?: string | null;
          mode?: Database["public"]["Enums"]["tutor_mode"];
          title?: string | null;
          message_count?: number;
          tokens_used?: number;
          started_at?: string;
          ended_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          course_id?: string | null;
          topic_id?: string | null;
          mode?: Database["public"]["Enums"]["tutor_mode"];
          title?: string | null;
          message_count?: number;
          tokens_used?: number;
          started_at?: string;
          ended_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tutor_sessions_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tutor_sessions_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tutor_sessions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_notes: {
        Row: {
          id: string;
          user_id: string;
          kind: Database["public"]["Enums"]["note_kind"];
          topic_id: string | null;
          question_id: string | null;
          title: string | null;
          body: string | null;
          front: string | null;
          back: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          kind: Database["public"]["Enums"]["note_kind"];
          topic_id?: string | null;
          question_id?: string | null;
          title?: string | null;
          body?: string | null;
          front?: string | null;
          back?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          kind?: Database["public"]["Enums"]["note_kind"];
          topic_id?: string | null;
          question_id?: string | null;
          title?: string | null;
          body?: string | null;
          front?: string | null;
          back?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_notes_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_notes_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_notes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      webhook_events: {
        Row: {
          event_id: string;
          event_type: string | null;
          processed_at: string;
        };
        Insert: {
          event_id: string;
          event_type?: string | null;
          processed_at?: string;
        };
        Update: {
          event_id?: string;
          event_type?: string | null;
          processed_at?: string;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: {
      attempt_context: "practice" | "exam" | "srs" | "diagnostic" | "tutor";
      class_level: "5th" | "4th" | "3rd" | "2nd" | "1st" | "refrigeration" | "compressor" | "special_boiler";
      content_status: "draft" | "published" | "archived";
      difficulty: "easy" | "medium" | "hard";
      email_status: "pending" | "subscribed" | "unsubscribed" | "bounced";
      enrollment_source: "free" | "level_pass" | "all_access" | "corporate" | "grant";
      exam_attempt_status: "in_progress" | "submitted" | "abandoned";
      kb_source_type: "lesson" | "syllabus" | "curated" | "note" | "question_explanation";
      locale: "en" | "fr";
      member_role: "owner" | "admin" | "member";
      note_kind: "note" | "flashcard" | "saved_question";
      org_member_status: "invited" | "active" | "revoked";
      referral_status: "pending" | "signed_up" | "converted" | "rewarded";
      review_status: "pending" | "in_review" | "approved" | "changes_requested" | "rejected";
      seat_status: "available" | "assigned" | "revoked";
      subscription_status: "trialing" | "active" | "past_due" | "canceled" | "incomplete" | "incomplete_expired" | "unpaid" | "paused";
      subscription_tier: "free" | "practice" | "level_pass" | "all_access" | "corporate";
      tutor_assessment: "correct" | "partial" | "incorrect";
      tutor_mode: "live" | "offline_coach";
      tutor_role: "system" | "user" | "assistant";
      user_role: "student" | "author" | "reviewer" | "admin";
      verification_status: "draft" | "ai_drafted" | "human_verified" | "rejected";
    };
    CompositeTypes: { [_ in never]: never };
  };
};
