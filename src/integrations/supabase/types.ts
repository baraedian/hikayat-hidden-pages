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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      map_collections: {
        Row: {
          map_image_url: string
          picture_url: string
          show_travel_path: boolean
          story_id: string
        }
        ComputedFields: never
        Insert: {
          map_image_url?: string
          picture_url?: string
          show_travel_path?: boolean
          story_id: string
        }
        Update: {
          map_image_url?: string
          picture_url?: string
          show_travel_path?: boolean
          story_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "map_collections_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: true
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      map_hotspots: {
        Row: {
          dialogue_ar: string
          dialogue_en: string
          dialogue_fr: string
          fact_ar: string
          fact_en: string
          fact_fr: string
          id: string
          kind: string
          location_id: string
          speaker_name_ar: string
          speaker_name_en: string
          speaker_name_fr: string
          title_ar: string
          title_en: string
          title_fr: string
          x_percent: number
          y_percent: number
        }
        ComputedFields: never
        Insert: {
          dialogue_ar?: string
          dialogue_en?: string
          dialogue_fr?: string
          fact_ar?: string
          fact_en?: string
          fact_fr?: string
          id?: string
          kind?: string
          location_id: string
          speaker_name_ar?: string
          speaker_name_en?: string
          speaker_name_fr?: string
          title_ar?: string
          title_en?: string
          title_fr?: string
          x_percent: number
          y_percent: number
        }
        Update: {
          dialogue_ar?: string
          dialogue_en?: string
          dialogue_fr?: string
          fact_ar?: string
          fact_en?: string
          fact_fr?: string
          id?: string
          kind?: string
          location_id?: string
          speaker_name_ar?: string
          speaker_name_en?: string
          speaker_name_fr?: string
          title_ar?: string
          title_en?: string
          title_fr?: string
          x_percent?: number
          y_percent?: number
        }
        Relationships: [
          {
            foreignKeyName: "map_hotspots_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "map_locations"
            referencedColumns: ["id"]
          },
        ]
      }
      map_locations: {
        Row: {
          clock_year: number | null
          id: string
          order_index: number
          quiz_options: NonNullable<Json>
          quiz_question_ar: string
          quiz_question_en: string
          quiz_question_fr: string
          scene_image_url: string
          stamp_image_url: string
          stamp_name_ar: string
          stamp_name_en: string
          stamp_name_fr: string
          status: string
          story_id: string | null
          subtitle_ar: string
          subtitle_en: string
          subtitle_fr: string
          title_ar: string
          title_en: string
          title_fr: string
          x_percent: number
          y_percent: number
        }
        ComputedFields: never
        Insert: {
          clock_year?: number | null
          id: string
          order_index?: number
          quiz_options?: NonNullable<Json>
          quiz_question_ar?: string
          quiz_question_en?: string
          quiz_question_fr?: string
          scene_image_url?: string
          stamp_image_url?: string
          stamp_name_ar?: string
          stamp_name_en?: string
          stamp_name_fr?: string
          status?: string
          story_id?: string | null
          subtitle_ar?: string
          subtitle_en?: string
          subtitle_fr?: string
          title_ar?: string
          title_en?: string
          title_fr?: string
          x_percent: number
          y_percent: number
        }
        Update: {
          clock_year?: number | null
          id?: string
          order_index?: number
          quiz_options?: NonNullable<Json>
          quiz_question_ar?: string
          quiz_question_en?: string
          quiz_question_fr?: string
          scene_image_url?: string
          stamp_image_url?: string
          stamp_name_ar?: string
          stamp_name_en?: string
          stamp_name_fr?: string
          status?: string
          story_id?: string | null
          subtitle_ar?: string
          subtitle_en?: string
          subtitle_fr?: string
          title_ar?: string
          title_en?: string
          title_fr?: string
          x_percent?: number
          y_percent?: number
        }
        Relationships: [
          {
            foreignKeyName: "map_locations_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      map_settings: {
        Row: {
          id: string
          map_image_url: string
          show_travel_path: boolean
        }
        ComputedFields: never
        Insert: {
          id?: string
          map_image_url?: string
          show_travel_path?: boolean
        }
        Update: {
          id?: string
          map_image_url?: string
          show_travel_path?: boolean
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          categories: NonNullable<Json>
          id: string
          logos: NonNullable<Json>
          slides: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          categories?: NonNullable<Json>
          id?: string
          logos?: NonNullable<Json>
          slides?: NonNullable<Json>
        }
        Update: {
          categories?: NonNullable<Json>
          id?: string
          logos?: NonNullable<Json>
          slides?: NonNullable<Json>
        }
        Relationships: []
      }
      stories: {
        Row: {
          age_group: string
          author: string
          category_id: string
          cover_alt: string
          cover_path: string
          created_at: string
          description: string
          id: string
          illustrator: string
          is_sample: boolean
          mode: string
          published: boolean
          title: string
          units: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          age_group?: string
          author?: string
          category_id?: string
          cover_alt?: string
          cover_path?: string
          created_at?: string
          description?: string
          id?: string
          illustrator?: string
          is_sample?: boolean
          mode?: string
          published?: boolean
          title: string
          units?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          age_group?: string
          author?: string
          category_id?: string
          cover_alt?: string
          cover_path?: string
          created_at?: string
          description?: string
          id?: string
          illustrator?: string
          is_sample?: boolean
          mode?: string
          published?: boolean
          title?: string
          units?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      story_translations: {
        Row: {
          audio_path: string
          cover_alt: string
          cover_path: string
          description: string
          locale: string
          seo_description: string
          seo_title: string
          status: string
          story_id: string
          title: string
          units: NonNullable<Json>
          video_path: string
        }
        ComputedFields: never
        Insert: {
          audio_path?: string
          cover_alt?: string
          cover_path?: string
          description?: string
          locale: string
          seo_description?: string
          seo_title?: string
          status?: string
          story_id: string
          title?: string
          units?: NonNullable<Json>
          video_path?: string
        }
        Update: {
          audio_path?: string
          cover_alt?: string
          cover_path?: string
          description?: string
          locale?: string
          seo_description?: string
          seo_title?: string
          status?: string
          story_id?: string
          title?: string
          units?: NonNullable<Json>
          video_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_translations_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      map_media_reference: { Args: { _path: string }; Returns: boolean }
      public_story_editions: {
        Args: { _id?: string; _locale: string }
        Returns: Json[]
      }
      published_media_reference: { Args: { _path: string }; Returns: boolean }
      save_multilingual_story: { Args: { _story: Json }; Returns: string }
    }
    Enums: {
      app_role: "admin"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin"],
    },
  },
} as const
