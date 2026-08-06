export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      evaluations: {
        Row: {
          baseline: number | null
          created_at: string | null
          gap: number | null
          habit_id: string | null
          id: string
          log_id: string | null
          metric_id: string | null
          progress: number | null
          status: string | null
          target: number | null
          user_id: string | null
          value: number | null
        }
        Insert: {
          baseline?: number | null
          created_at?: string | null
          gap?: number | null
          habit_id?: string | null
          id?: string
          log_id?: string | null
          metric_id?: string | null
          progress?: number | null
          status?: string | null
          target?: number | null
          user_id?: string | null
          value?: number | null
        }
        Update: {
          baseline?: number | null
          created_at?: string | null
          gap?: number | null
          habit_id?: string | null
          id?: string
          log_id?: string | null
          metric_id?: string | null
          progress?: number | null
          status?: string | null
          target?: number | null
          user_id?: string | null
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "evaluations_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluations_log_id_fkey"
            columns: ["log_id"]
            isOneToOne: false
            referencedRelation: "logs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluations_metric_id_fkey"
            columns: ["metric_id"]
            isOneToOne: false
            referencedRelation: "metrics"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_habits: {
        Row: {
          associated_at: string
          goal_id: string
          habit_id: string
        }
        Insert: {
          associated_at?: string
          goal_id: string
          habit_id: string
        }
        Update: {
          associated_at?: string
          goal_id?: string
          habit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_habits_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_habits_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_review_artifacts: {
        Row: {
          generated_at: string
          goal_id: string
          horizon: string
          id: string
          payload: Json
          period_end_date_key: string
          period_start_date_key: string
          reference_date: string
          timezone: string
          user_id: string
        }
        Insert: {
          generated_at?: string
          goal_id: string
          horizon: string
          id?: string
          payload: Json
          period_end_date_key: string
          period_start_date_key: string
          reference_date: string
          timezone?: string
          user_id: string
        }
        Update: {
          generated_at?: string
          goal_id?: string
          horizon?: string
          id?: string
          payload?: Json
          period_end_date_key?: string
          period_start_date_key?: string
          reference_date?: string
          timezone?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_review_artifacts_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          archived_at: string | null
          completed_at: string | null
          config: Json
          created_at: string
          description: string | null
          display_order: number
          id: string
          status: string
          title: string
          user_id: string
        }
        Insert: {
          archived_at?: string | null
          completed_at?: string | null
          config?: Json
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          status?: string
          title: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          completed_at?: string | null
          config?: Json
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      habits: {
        Row: {
          activity_archetype_id: string | null
          archetype_config: Json | null
          category: string | null
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string
          user_id: string | null
        }
        Insert: {
          activity_archetype_id?: string | null
          archetype_config?: Json | null
          category?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          user_id?: string | null
        }
        Update: {
          activity_archetype_id?: string | null
          archetype_config?: Json | null
          category?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      capacity_events: {
        Row: {
          active_habit_ids: string[]
          affected_goal_ids: string[]
          affected_habit_ids: string[]
          completed_at: string | null
          created_at: string
          end_date: string
          expectation_strategy: string
          id: string
          notes: string | null
          optional_habit_ids: string[]
          start_date: string
          status: string
          title: string
          type: string
          user_id: string
        }
        Insert: {
          active_habit_ids?: string[]
          affected_goal_ids?: string[]
          affected_habit_ids?: string[]
          completed_at?: string | null
          created_at?: string
          end_date: string
          expectation_strategy?: string
          id?: string
          notes?: string | null
          optional_habit_ids?: string[]
          start_date: string
          status?: string
          title: string
          type: string
          user_id: string
        }
        Update: {
          active_habit_ids?: string[]
          affected_goal_ids?: string[]
          affected_habit_ids?: string[]
          completed_at?: string | null
          created_at?: string
          end_date?: string
          expectation_strategy?: string
          id?: string
          notes?: string | null
          optional_habit_ids?: string[]
          start_date?: string
          status?: string
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      habit_relationships: {
        Row: {
          created_at: string
          id: string
          relationship_type: string
          source_habit_id: string
          target_habit_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          relationship_type: string
          source_habit_id: string
          target_habit_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          relationship_type?: string
          source_habit_id?: string
          target_habit_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "habit_relationships_source_habit_id_fkey"
            columns: ["source_habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "habit_relationships_target_habit_id_fkey"
            columns: ["target_habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      log_entries: {
        Row: {
          id: string
          log_id: string | null
          metric_id: string | null
          value: number
        }
        Insert: {
          id?: string
          log_id?: string | null
          metric_id?: string | null
          value: number
        }
        Update: {
          id?: string
          log_id?: string | null
          metric_id?: string | null
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "log_entries_log_id_fkey"
            columns: ["log_id"]
            isOneToOne: false
            referencedRelation: "logs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "log_entries_metric_id_fkey"
            columns: ["metric_id"]
            isOneToOne: false
            referencedRelation: "metrics"
            referencedColumns: ["id"]
          },
        ]
      }
      logs: {
        Row: {
          accuracy: number | null
          created_at: string | null
          date: string | null
          external_id: string | null
          habit_id: string | null
          id: string
          kills: number | null
          metadata: Json | null
          misses: number | null
          scenario_id: string | null
          score: number | null
          session_timestamp: string | null
          source: string
          targets: number | null
          user_id: string | null
        }
        Insert: {
          accuracy?: number | null
          created_at?: string | null
          date?: string | null
          external_id?: string | null
          habit_id?: string | null
          id?: string
          kills?: number | null
          metadata?: Json | null
          misses?: number | null
          scenario_id?: string | null
          score?: number | null
          session_timestamp?: string | null
          source?: string
          targets?: number | null
          user_id?: string | null
        }
        Update: {
          accuracy?: number | null
          created_at?: string | null
          date?: string | null
          external_id?: string | null
          habit_id?: string | null
          id?: string
          kills?: number | null
          metadata?: Json | null
          misses?: number | null
          scenario_id?: string | null
          score?: number | null
          session_timestamp?: string | null
          source?: string
          targets?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "logs_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "logs_scenario_id_fkey"
            columns: ["scenario_id"]
            isOneToOne: false
            referencedRelation: "scenarios"
            referencedColumns: ["id"]
          },
        ]
      }
      metrics: {
        Row: {
          baseline: number | null
          created_at: string | null
          direction: string | null
          habit_id: string | null
          id: string
          name: string
          target: number | null
          unit: string | null
        }
        Insert: {
          baseline?: number | null
          created_at?: string | null
          direction?: string | null
          habit_id?: string | null
          id?: string
          name: string
          target?: number | null
          unit?: string | null
        }
        Update: {
          baseline?: number | null
          created_at?: string | null
          direction?: string | null
          habit_id?: string | null
          id?: string
          name?: string
          target?: number | null
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "metrics_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      scenarios: {
        Row: {
          category: string | null
          created_at: string | null
          habit_id: string | null
          id: string
          is_active: boolean | null
          is_benchmark: boolean | null
          name: string
        }
        Insert: {
          category?: string | null
          created_at?: string | null
          habit_id?: string | null
          id?: string
          is_active?: boolean | null
          is_benchmark?: boolean | null
          name: string
        }
        Update: {
          category?: string | null
          created_at?: string | null
          habit_id?: string | null
          id?: string
          is_active?: boolean | null
          is_benchmark?: boolean | null
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "scenarios_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      seed_aim_training_metrics: {
        Args: { p_habit_id: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
