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
      ai_usage_logs: {
        Row: {
          created_at: string
          feature: string
          id: string
          model: string
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          feature: string
          id?: string
          model: string
          status: string
          user_id: string
        }
        Update: {
          created_at?: string
          feature?: string
          id?: string
          model?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      bizum_requests: {
        Row: {
          amount: number
          created_at: string
          id: string
          note: string | null
          phone_last4: string | null
          plan: string
          reviewed_at: string | null
          status: string
          user_email: string | null
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          note?: string | null
          phone_last4?: string | null
          plan: string
          reviewed_at?: string | null
          status?: string
          user_email?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          note?: string | null
          phone_last4?: string | null
          plan?: string
          reviewed_at?: string | null
          status?: string
          user_email?: string | null
          user_id?: string
        }
        Relationships: []
      }
      batch_cooking_plans: {
        Row: {
          config: Json
          created_at: string
          id: string
          plan: Json
          selected_recipe_ids: string[]
          status: string
          supermarket: string
          title: string
          updated_at: string
          user_id: string
          version: number
        }
        Insert: {
          config?: Json
          created_at?: string
          id?: string
          plan?: Json
          selected_recipe_ids?: string[]
          status?: string
          supermarket?: string
          title?: string
          updated_at?: string
          user_id: string
          version?: number
        }
        Update: {
          config?: Json
          created_at?: string
          id?: string
          plan?: Json
          selected_recipe_ids?: string[]
          status?: string
          supermarket?: string
          title?: string
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: []
      }
      fridge_consumptions: {
        Row: {
          adjustments: Json
          consumption_key: string
          created_at: string
          id: string
          recipe_title: string
          user_id: string
        }
        Insert: {
          adjustments?: Json
          consumption_key: string
          created_at?: string
          id?: string
          recipe_title?: string
          user_id: string
        }
        Update: {
          adjustments?: Json
          consumption_key?: string
          created_at?: string
          id?: string
          recipe_title?: string
          user_id?: string
        }
        Relationships: []
      }
      fridge_inventory_items: {
        Row: {
          confidence: number | null
          created_at: string
          id: string
          name: string
          normalized_name: string
          quantity: number
          source: string
          unit: string
          updated_at: string
          user_id: string
        }
        Insert: {
          confidence?: number | null
          created_at?: string
          id?: string
          name: string
          normalized_name: string
          quantity?: number
          source?: string
          unit?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          confidence?: number | null
          created_at?: string
          id?: string
          name?: string
          normalized_name?: string
          quantity?: number
          source?: string
          unit?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      meal_plans: {
        Row: {
          created_at: string
          data: Json
          id: string
          updated_at: string
          user_id: string
          week_start: string
        }
        Insert: {
          created_at?: string
          data?: Json
          id?: string
          updated_at?: string
          user_id: string
          week_start: string
        }
        Update: {
          created_at?: string
          data?: Json
          id?: string
          updated_at?: string
          user_id?: string
          week_start?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          email: string | null
          full_name: string | null
          id: string
          is_creator: boolean
          paypal_subscription_id: string | null
          plan: string
          preferences: Json
          premium_expires_at: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          subscription_status: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          is_creator?: boolean
          paypal_subscription_id?: string | null
          plan?: string
          preferences?: Json
          premium_expires_at?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          is_creator?: boolean
          paypal_subscription_id?: string | null
          plan?: string
          preferences?: Json
          premium_expires_at?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string
          updated_at?: string
        }
        Relationships: []
      }
      registration_survey_responses: {
        Row: {
          cooking_frequency: string
          cooking_level: string
          created_at: string
          diet_presets: string[]
          display_name: string | null
          email: string | null
          household_size: number
          id: string
          intolerances: string[]
          main_goal: string
          max_cooking_time: string
          planning_style: string
          raw_preferences: Json
          raw_survey: Json
          responses: Json
          student_mode: boolean
          tools: string[]
          updated_at: string
          user_id: string
          weekly_budget_euros: number
        }
        Insert: {
          cooking_frequency: string
          cooking_level: string
          created_at?: string
          diet_presets?: string[]
          display_name?: string | null
          email?: string | null
          household_size: number
          id?: string
          intolerances?: string[]
          main_goal: string
          max_cooking_time: string
          planning_style: string
          raw_preferences?: Json
          raw_survey?: Json
          responses?: Json
          student_mode?: boolean
          tools?: string[]
          updated_at?: string
          user_id: string
          weekly_budget_euros: number
        }
        Update: {
          cooking_frequency?: string
          cooking_level?: string
          created_at?: string
          diet_presets?: string[]
          display_name?: string | null
          email?: string | null
          household_size?: number
          id?: string
          intolerances?: string[]
          main_goal?: string
          max_cooking_time?: string
          planning_style?: string
          raw_preferences?: Json
          raw_survey?: Json
          responses?: Json
          student_mode?: boolean
          tools?: string[]
          updated_at?: string
          user_id?: string
          weekly_budget_euros?: number
        }
        Relationships: []
      }
      recipe_cache: {
        Row: {
          created_at: string
          created_by: string | null
          data: Json
          hits: number
          id: string
          prompt_hash: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          data: Json
          hits?: number
          id?: string
          prompt_hash: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data?: Json
          hits?: number
          id?: string
          prompt_hash?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      recipes: {
        Row: {
          created_at: string
          data: Json
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          data: Json
          id?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          data?: Json
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      shopping_list_items: {
        Row: {
          category: string
          checked: boolean
          created_at: string
          id: string
          metadata: Json
          name: string
          quantity: number | null
          shopping_list_id: string
          source_recipe_id: string | null
          source_recipe_title: string | null
          unit: string
          updated_at: string
          user_id: string
        }
        Insert: {
          category?: string
          checked?: boolean
          created_at?: string
          id?: string
          metadata?: Json
          name: string
          quantity?: number | null
          shopping_list_id: string
          source_recipe_id?: string | null
          source_recipe_title?: string | null
          unit?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          checked?: boolean
          created_at?: string
          id?: string
          metadata?: Json
          name?: string
          quantity?: number | null
          shopping_list_id?: string
          source_recipe_id?: string | null
          source_recipe_title?: string | null
          unit?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shopping_list_items_shopping_list_id_fkey"
            columns: ["shopping_list_id"]
            isOneToOne: false
            referencedRelation: "shopping_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      shopping_lists: {
        Row: {
          created_at: string
          id: string
          source: string
          source_id: string | null
          title: string
          updated_at: string
          user_id: string
          week_end: string | null
          week_start: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          source?: string
          source_id?: string | null
          title: string
          updated_at?: string
          user_id: string
          week_end?: string | null
          week_start?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          source?: string
          source_id?: string | null
          title?: string
          updated_at?: string
          user_id?: string
          week_end?: string | null
          week_start?: string | null
        }
        Relationships: []
      }
      usage_limits: {
        Row: {
          created_at: string
          date: string
          fridge_feature_used: boolean
          id: string
          recipes_generated_today: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          date?: string
          fridge_feature_used?: boolean
          id?: string
          recipes_generated_today?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          date?: string
          fridge_feature_used?: boolean
          id?: string
          recipes_generated_today?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      activate_premium_for_user: { Args: { _uid: string }; Returns: undefined }
      consume_fridge_inventory: {
        Args: {
          _adjustments: Json
          _consumption_key: string
          _recipe_title: string
        }
        Returns: boolean
      }
      is_creator: { Args: { _uid: string }; Returns: boolean }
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
