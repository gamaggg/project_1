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
      coin_transactions: {
        Row: {
          amount: number
          created_at: string
          id: number
          label: string
          reason: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: never
          label: string
          reason: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: never
          label?: string
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coin_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coin_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_stats"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_log: {
        Row: {
          catch_id: number | null
          created_at: string
          id: number
          kind: string
          previous_owner_id: string | null
          territory_id: string
          user_id: string
        }
        Insert: {
          catch_id?: number | null
          created_at?: string
          id?: never
          kind: string
          previous_owner_id?: string | null
          territory_id: string
          user_id: string
        }
        Update: {
          catch_id?: number | null
          created_at?: string
          id?: never
          kind?: string
          previous_owner_id?: string | null
          territory_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_catch_id_fkey"
            columns: ["catch_id"]
            isOneToOne: false
            referencedRelation: "catches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_previous_owner_id_fkey"
            columns: ["previous_owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_previous_owner_id_fkey"
            columns: ["previous_owner_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_territory_id_fkey"
            columns: ["territory_id"]
            isOneToOne: false
            referencedRelation: "territories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_territory_id_fkey"
            columns: ["territory_id"]
            isOneToOne: false
            referencedRelation: "territories_with_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_stats"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_actions: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          details: string
          id: number
          target_user_id: string | null
          territory_id: string | null
        }
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          details: string
          id?: number
          target_user_id?: string | null
          territory_id?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          details?: string
          id?: number
          target_user_id?: string | null
          territory_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_actions_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_actions_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_actions_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_actions_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_actions_territory_id_fkey"
            columns: ["territory_id"]
            isOneToOne: false
            referencedRelation: "territories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_actions_territory_id_fkey"
            columns: ["territory_id"]
            isOneToOne: false
            referencedRelation: "territories_with_stats"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          author_id: string | null
          body: string
          broadcast_telegram: boolean
          button_label: string | null
          button_url: string | null
          created_at: string
          id: number
          photo_url: string | null
        }
        Insert: {
          author_id?: string | null
          body: string
          broadcast_telegram?: boolean
          button_label?: string | null
          button_url?: string | null
          created_at?: string
          id?: never
          photo_url?: string | null
        }
        Update: {
          author_id?: string | null
          body?: string
          broadcast_telegram?: boolean
          button_label?: string | null
          button_url?: string | null
          created_at?: string
          id?: never
          photo_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "announcements_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_stats"
            referencedColumns: ["id"]
          },
        ]
      }
      catch_likes: {
        Row: {
          catch_id: number
          created_at: string
          user_id: string
        }
        Insert: {
          catch_id: number
          created_at?: string
          user_id: string
        }
        Update: {
          catch_id?: number
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "catch_likes_catch_id_fkey"
            columns: ["catch_id"]
            isOneToOne: false
            referencedRelation: "catches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catch_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catch_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_stats"
            referencedColumns: ["id"]
          },
        ]
      }
      catch_comments: {
        Row: {
          body: string
          catch_id: number
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          id: number
          parent_id: number | null
          reply_to_user_id: string | null
          user_id: string
        }
        Insert: {
          body: string
          catch_id: number
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: never
          parent_id?: number | null
          reply_to_user_id?: string | null
          user_id: string
        }
        Update: {
          body?: string
          catch_id?: number
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: never
          parent_id?: number | null
          reply_to_user_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      catch_reports: {
        Row: {
          catch_id: number
          created_at: string
          id: number
          reason: string
          reporter_id: string
        }
        Insert: {
          catch_id: number
          created_at?: string
          id?: number
          reason: string
          reporter_id: string
        }
        Update: {
          catch_id?: number
          created_at?: string
          id?: number
          reason?: string
          reporter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "catch_reports_catch_id_fkey"
            columns: ["catch_id"]
            isOneToOne: false
            referencedRelation: "catches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catch_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catch_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_stats"
            referencedColumns: ["id"]
          },
        ]
      }
      catches: {
        Row: {
          bait: string | null
          caught_at: string
          echo: boolean
          id: number
          length_cm: number | null
          method: string | null
          photo_url: string
          species: string
          species_changed: boolean
          measures_changed: boolean
          territory_id: string
          user_id: string
          weight_kg: number | null
        }
        Insert: {
          bait?: string | null
          caught_at?: string
          echo?: boolean
          id?: never
          length_cm?: number | null
          method?: string | null
          photo_url: string
          species: string
          territory_id: string
          user_id: string
          weight_kg?: number | null
        }
        Update: {
          bait?: string | null
          caught_at?: string
          echo?: boolean
          id?: never
          length_cm?: number | null
          method?: string | null
          photo_url?: string
          species?: string
          territory_id?: string
          user_id?: string
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "catches_species_fkey"
            columns: ["species"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "catches_territory_id_fkey"
            columns: ["territory_id"]
            isOneToOne: false
            referencedRelation: "territories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catches_territory_id_fkey"
            columns: ["territory_id"]
            isOneToOne: false
            referencedRelation: "territories_with_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_stats"
            referencedColumns: ["id"]
          },
        ]
      }
      catch_conditions: {
        Row: {
          air_temp: number | null
          catch_id: number
          fetched_at: string
          gusts: number | null
          pressure: number | null
          pressure_trend: number | null
          water_temp: number | null
          wave: number | null
          weather_code: number | null
          wind: number | null
          wind_dir: number | null
        }
        Insert: {
          air_temp?: number | null
          catch_id: number
          fetched_at?: string
          gusts?: number | null
          pressure?: number | null
          pressure_trend?: number | null
          water_temp?: number | null
          wave?: number | null
          weather_code?: number | null
          wind?: number | null
          wind_dir?: number | null
        }
        Update: {
          air_temp?: number | null
          catch_id?: number
          fetched_at?: string
          gusts?: number | null
          pressure?: number | null
          pressure_trend?: number | null
          water_temp?: number | null
          wave?: number | null
          weather_code?: number | null
          wind?: number | null
          wind_dir?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "catch_conditions_catch_id_fkey"
            columns: ["catch_id"]
            isOneToOne: true
            referencedRelation: "catches"
            referencedColumns: ["id"]
          },
        ]
      }
      diary_catches: {
        Row: {
          caught_at: string
          created_at: string
          day: string
          id: number
          lat: number | null
          length_cm: number | null
          lng: number | null
          photo_url: string
          species: string
          territory_id: string | null
          user_id: string
          weight_kg: number | null
        }
        Insert: {
          caught_at: string
          created_at?: string
          day: string
          id?: number
          lat?: number | null
          length_cm?: number | null
          lng?: number | null
          photo_url: string
          species: string
          territory_id?: string | null
          user_id?: string
          weight_kg?: number | null
        }
        Update: {
          caught_at?: string
          created_at?: string
          day?: string
          id?: number
          lat?: number | null
          length_cm?: number | null
          lng?: number | null
          photo_url?: string
          species?: string
          territory_id?: string | null
          user_id?: string
          weight_kg?: number | null
        }
        Relationships: []
      }
      diary_days: {
        Row: {
          created_at: string
          day: string
          note: string | null
          territory_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          day: string
          note?: string | null
          territory_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          note?: string | null
          territory_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      follows: {
        Row: {
          created_at: string
          followee_id: string
          follower_id: string
        }
        Insert: {
          created_at?: string
          followee_id: string
          follower_id: string
        }
        Update: {
          created_at?: string
          followee_id?: string
          follower_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_followee_id_fkey"
            columns: ["followee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_followee_id_fkey"
            columns: ["followee_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_stats"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          catch_id: number | null
          created_at: string
          id: number
          kind: string
          payload: Json | null
          read_at: string | null
          telegram_digested_at: string | null
          territory_id: string | null
          user_id: string
        }
        Insert: {
          actor_id?: string | null
          catch_id?: number | null
          created_at?: string
          id?: never
          kind: string
          payload?: Json | null
          read_at?: string | null
          telegram_digested_at?: string | null
          territory_id?: string | null
          user_id: string
        }
        Update: {
          actor_id?: string | null
          catch_id?: number | null
          created_at?: string
          id?: never
          kind?: string
          payload?: Json | null
          read_at?: string | null
          telegram_digested_at?: string | null
          territory_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_catch_id_fkey"
            columns: ["catch_id"]
            isOneToOne: false
            referencedRelation: "catches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_territory_id_fkey"
            columns: ["territory_id"]
            isOneToOne: false
            referencedRelation: "territories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_territory_id_fkey"
            columns: ["territory_id"]
            isOneToOne: false
            referencedRelation: "territories_with_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_stats"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          birth_date: string | null
          can_add_catch_from_gallery: boolean
          can_add_catch_manually: boolean
          can_block_users: boolean
          can_moderate_reports: boolean
          can_review_panoramas: boolean
          can_view_stats: boolean
          can_view_limits: boolean
          can_message_players: boolean
          can_view_all_users: boolean
          city: string
          coins: number
          created_at: string
          display_name: string
          equipped_frame: string | null
          equipped_name_style: string | null
          equipped_skin: string | null
          gender: string | null
          height_cm: number | null
          hero_bg: string | null
          id: string
          is_admin: boolean
          is_blocked: boolean
          is_super_admin: boolean
          location: string | null
          onboarding_completed: boolean
          public_id: string
          telegram_id: number | null
          territory_color: string | null
          tg_auto_enabled_at: string | null
          tg_auto_notice_at: string | null
          tg_choice_at: string | null
          tg_notifications_enabled: boolean
          tg_unreachable_at: string | null
          weight_kg: number | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          birth_date?: string | null
          can_add_catch_from_gallery?: boolean
          can_add_catch_manually?: boolean
          can_block_users?: boolean
          can_moderate_reports?: boolean
          can_review_panoramas?: boolean
          can_view_stats?: boolean
          can_view_limits?: boolean
          can_message_players?: boolean
          can_view_all_users?: boolean
          city?: string
          coins?: number
          created_at?: string
          display_name?: string
          equipped_frame?: string | null
          equipped_name_style?: string | null
          equipped_skin?: string | null
          gender?: string | null
          height_cm?: number | null
          hero_bg?: string | null
          id: string
          is_admin?: boolean
          is_blocked?: boolean
          is_super_admin?: boolean
          location?: string | null
          onboarding_completed?: boolean
          public_id: string
          telegram_id?: number | null
          territory_color?: string | null
          tg_auto_enabled_at?: string | null
          tg_auto_notice_at?: string | null
          tg_choice_at?: string | null
          tg_notifications_enabled?: boolean
          tg_unreachable_at?: string | null
          weight_kg?: number | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          birth_date?: string | null
          can_add_catch_from_gallery?: boolean
          can_add_catch_manually?: boolean
          can_block_users?: boolean
          can_moderate_reports?: boolean
          can_review_panoramas?: boolean
          can_view_stats?: boolean
          can_view_limits?: boolean
          can_message_players?: boolean
          can_view_all_users?: boolean
          city?: string
          coins?: number
          created_at?: string
          display_name?: string
          equipped_frame?: string | null
          equipped_name_style?: string | null
          equipped_skin?: string | null
          gender?: string | null
          height_cm?: number | null
          hero_bg?: string | null
          id?: string
          is_admin?: boolean
          is_blocked?: boolean
          is_super_admin?: boolean
          location?: string | null
          onboarding_completed?: boolean
          public_id?: string
          telegram_id?: number | null
          territory_color?: string | null
          tg_auto_enabled_at?: string | null
          tg_auto_notice_at?: string | null
          tg_choice_at?: string | null
          tg_notifications_enabled?: boolean
          tg_unreachable_at?: string | null
          weight_kg?: number | null
        }
        Relationships: []
      }
      buffs: {
        Row: {
          description: string
          duration_hours: number | null
          id: string
          name: string
          price: number
          sort_order: number
        }
        Insert: {
          description: string
          duration_hours?: number | null
          id: string
          name: string
          price: number
          sort_order?: number
        }
        Update: {
          description?: string
          duration_hours?: number | null
          id?: string
          name?: string
          price?: number
          sort_order?: number
        }
        Relationships: []
      }
      active_buffs: {
        Row: {
          activated_at: string
          buff_id: string
          consumed: boolean
          expires_at: string
          id: number
          user_id: string
        }
        Insert: {
          activated_at?: string
          buff_id: string
          consumed?: boolean
          expires_at: string
          id?: number
          user_id: string
        }
        Update: {
          activated_at?: string
          buff_id?: string
          consumed?: boolean
          expires_at?: string
          id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "active_buffs_buff_id_fkey"
            columns: ["buff_id"]
            isOneToOne: false
            referencedRelation: "buffs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "active_buffs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_challenge_weeks: {
        Row: {
          extra_slot_bought: boolean
          swap_used: boolean
          user_id: string
          week_start: string
        }
        Insert: {
          extra_slot_bought?: boolean
          swap_used?: boolean
          user_id: string
          week_start: string
        }
        Update: {
          extra_slot_bought?: boolean
          swap_used?: boolean
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_challenge_weeks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      challenges: {
        Row: {
          city_scope: string | null
          coin_reward: number
          description: string
          id: string
          metric: string
          name: string
          params: Json
          sort_order: number
          target: number
          tier: string
        }
        Insert: {
          city_scope?: string | null
          coin_reward?: number
          description: string
          id: string
          metric: string
          name: string
          params?: Json
          sort_order?: number
          target?: number
          tier: string
        }
        Update: {
          city_scope?: string | null
          coin_reward?: number
          description?: string
          id?: string
          metric?: string
          name?: string
          params?: Json
          sort_order?: number
          target?: number
          tier?: string
        }
        Relationships: []
      }
      challenge_events: {
        Row: {
          catch_id: number | null
          created_at: string
          event_type: string
          id: number
          territory_id: string | null
          user_id: string
        }
        Insert: {
          catch_id?: number | null
          created_at?: string
          event_type: string
          id?: number
          territory_id?: string | null
          user_id: string
        }
        Update: {
          catch_id?: number | null
          created_at?: string
          event_type?: string
          id?: number
          territory_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_challenges: {
        Row: {
          challenge_id: string
          coin_reward: number
          completed_at: string | null
          created_at: string
          id: number
          settled: boolean
          target: number
          user_id: string
          week_start: string
        }
        Insert: {
          challenge_id: string
          coin_reward: number
          completed_at?: string | null
          created_at?: string
          id?: number
          settled?: boolean
          target: number
          user_id: string
          week_start: string
        }
        Update: {
          challenge_id?: string
          coin_reward?: number
          completed_at?: string | null
          created_at?: string
          id?: number
          settled?: boolean
          target?: number
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_challenges_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_challenges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_items: {
        Row: {
          category: string
          id: string
          name: string
          price: number
          purchasable: boolean
          sort_order: number
        }
        Insert: {
          category: string
          id: string
          name: string
          price: number
          purchasable?: boolean
          sort_order?: number
        }
        Update: {
          category?: string
          id?: string
          name?: string
          price?: number
          purchasable?: boolean
          sort_order?: number
        }
        Relationships: []
      }
      user_inventory: {
        Row: {
          item_id: string
          purchased_at: string
          user_id: string
        }
        Insert: {
          item_id: string
          purchased_at?: string
          user_id: string
        }
        Update: {
          item_id?: string
          purchased_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_inventory_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "shop_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_inventory_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_inventory_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_stats"
            referencedColumns: ["id"]
          },
        ]
      }
      species: {
        Row: {
          category: string
          key: string
          name: string
          sort_order: number
        }
        Insert: {
          category: string
          key: string
          name: string
          sort_order?: number
        }
        Update: {
          category?: string
          key?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      telegram_bot_starts: {
        Row: {
          chat_id: number
          followup_sent_at: string | null
          started_at: string
          stopped_at: string | null
        }
        Insert: {
          chat_id: number
          followup_sent_at?: string | null
          started_at?: string
          stopped_at?: string | null
        }
        Update: {
          chat_id?: number
          followup_sent_at?: string | null
          started_at?: string
          stopped_at?: string | null
        }
        Relationships: []
      }
      social_posts: {
        Row: {
          id: number
          platforms: string[]
          kind: string
          scheduled_at: string
          status: string
          body: string
          captions: Json
          media: Json
          feedback: string | null
          tg_message_id: number | null
          preview_sent_at: string | null
          decided_at: string | null
          published_at: string | null
          error: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          platforms: string[]
          kind?: string
          scheduled_at: string
          status?: string
          body?: string
          captions?: Json
          media?: Json
          feedback?: string | null
          tg_message_id?: number | null
          preview_sent_at?: string | null
          decided_at?: string | null
          published_at?: string | null
          error?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          platforms?: string[]
          kind?: string
          scheduled_at?: string
          status?: string
          body?: string
          captions?: Json
          media?: Json
          feedback?: string | null
          tg_message_id?: number | null
          preview_sent_at?: string | null
          decided_at?: string | null
          published_at?: string | null
          error?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      social_tokens: {
        Row: {
          name: string
          token: string
          expires_at: string
          refreshed_at: string
        }
        Insert: {
          name: string
          token: string
          expires_at: string
          refreshed_at?: string
        }
        Update: {
          name?: string
          token?: string
          expires_at?: string
          refreshed_at?: string
        }
        Relationships: []
      }
      social_requests: {
        Row: {
          name: string
          token: string
          expires_at: string
          updated_at: string
        }
        Insert: {
          name: string
          token: string
          expires_at: string
          updated_at?: string
        }
        Update: {
          name?: string
          token?: string
          expires_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      video_jobs: {
        Row: {
          id: number
          chat_id: number
          src_path: string
          caption_in: string
          status: string
          result_path: string | null
          caption_out: string | null
          feedback: string | null
          token: string
          sent_at: string | null
          bot_message_id: number | null
          error: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: number
          chat_id: number
          src_path: string
          caption_in?: string
          status?: string
          result_path?: string | null
          caption_out?: string | null
          feedback?: string | null
          token: string
          sent_at?: string | null
          bot_message_id?: number | null
          error?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          chat_id?: number
          src_path?: string
          caption_in?: string
          status?: string
          result_path?: string | null
          caption_out?: string | null
          feedback?: string | null
          token?: string
          sent_at?: string | null
          bot_message_id?: number | null
          error?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      fishing_sessions: {
        Row: {
          id: number
          user_id: string
          started_at: string
          ends_at: string
          ended_at: string | null
          chat_id: number | null
          message_id: number | null
          reminder_message_id: number | null
          reminded_at: string | null
          closed_at: string | null
          reminders: number
        }
        Insert: {
          id?: never
          user_id?: string
          started_at?: string
          ends_at?: string
          ended_at?: string | null
          chat_id?: number | null
          message_id?: number | null
          reminder_message_id?: number | null
          reminded_at?: string | null
          closed_at?: string | null
          reminders?: number
        }
        Update: {
          id?: never
          user_id?: string
          started_at?: string
          ends_at?: string
          ended_at?: string | null
          chat_id?: number | null
          message_id?: number | null
          reminder_message_id?: number | null
          reminded_at?: string | null
          closed_at?: string | null
          reminders?: number
        }
        Relationships: []
      }
      support_tickets: {
        Row: { id: number; user_id: string; body: string; photo_path: string | null; created_at: string; answered_at: string | null; started_by: string | null }
        Insert: { id?: never; user_id: string; body: string; photo_path?: string | null; created_at?: string; answered_at?: string | null; started_by?: string | null }
        Update: { id?: never; user_id?: string; body?: string; photo_path?: string | null; created_at?: string; answered_at?: string | null; started_by?: string | null }
        Relationships: []
      }
      support_replies: {
        Row: { id: number; ticket_id: number; admin_id: string | null; body: string; photo_path: string | null; created_at: string }
        Insert: { id?: never; ticket_id: number; admin_id?: string | null; body: string; photo_path?: string | null; created_at?: string }
        Update: { id?: never; ticket_id?: number; admin_id?: string | null; body?: string; photo_path?: string | null; created_at?: string }
        Relationships: [
          { foreignKeyName: "support_replies_ticket_id_fkey"; columns: ["ticket_id"]; isOneToOne: false; referencedRelation: "support_tickets"; referencedColumns: ["id"] },
        ]
      }
      support_messages: {
        Row: { id: number; ticket_id: number; body: string; photo_path: string | null; created_at: string }
        Insert: { id?: never; ticket_id: number; body: string; photo_path?: string | null; created_at?: string }
        Update: { id?: never; ticket_id?: number; body?: string; photo_path?: string | null; created_at?: string }
        Relationships: [
          { foreignKeyName: "support_messages_ticket_id_fkey"; columns: ["ticket_id"]; isOneToOne: false; referencedRelation: "support_tickets"; referencedColumns: ["id"] },
        ]
      }
      support_telegram_messages: {
        Row: { chat_id: number; message_id: number; ticket_id: number }
        Insert: { chat_id: number; message_id: number; ticket_id: number }
        Update: { chat_id?: number; message_id?: number; ticket_id?: number }
        Relationships: []
      }
      onboarding_messages: {
        Row: { chat_id: number; step: string; user_id: string | null; sent_at: string }
        Insert: { chat_id: number; step: string; user_id?: string | null; sent_at?: string }
        Update: { chat_id?: number; step?: string; user_id?: string | null; sent_at?: string }
        Relationships: []
      }
      telegram_broadcast_queue: {
        Row: {
          announcement_id: number
          chat_id: number
          id: number
          sent_at: string | null
        }
        Insert: {
          announcement_id: number
          chat_id: number
          id?: never
          sent_at?: string | null
        }
        Update: {
          announcement_id?: number
          chat_id?: number
          id?: never
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "telegram_broadcast_queue_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_link_tokens: {
        Row: {
          created_at: string
          expires_at: string
          token: string
          used_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          expires_at?: string
          token: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          token?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "telegram_link_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "telegram_link_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_stats"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_outbox: {
        Row: {
          attempts: number
          chat_id: number
          created_at: string
          deliver_after: string
          id: number
          last_error: string | null
          notification_id: number
          sent_at: string | null
        }
        Insert: {
          attempts?: number
          chat_id: number
          created_at?: string
          deliver_after?: string
          id?: never
          last_error?: string | null
          notification_id: number
          sent_at?: string | null
        }
        Update: {
          attempts?: number
          chat_id?: number
          created_at?: string
          deliver_after?: string
          id?: never
          last_error?: string | null
          notification_id?: number
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "telegram_outbox_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      territories: {
        Row: {
          claimed_at: string | null
          corners: Json | null
          created_at: string
          id: string
          is_deleted: boolean
          kind: Database["public"]["Enums"]["territory_kind"] | null
          kind_changed_at: string | null
          lat: number | null
          lng: number | null
          owner_id: string | null
          shield_until: string | null
        }
        Insert: {
          claimed_at?: string | null
          corners?: Json | null
          created_at?: string
          id: string
          is_deleted?: boolean
          kind?: Database["public"]["Enums"]["territory_kind"] | null
          kind_changed_at?: string | null
          lat?: number | null
          lng?: number | null
          owner_id?: string | null
          shield_until?: string | null
        }
        Update: {
          claimed_at?: string | null
          corners?: Json | null
          created_at?: string
          id?: string
          is_deleted?: boolean
          kind?: Database["public"]["Enums"]["territory_kind"] | null
          kind_changed_at?: string | null
          lat?: number | null
          lng?: number | null
          owner_id?: string | null
          shield_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "territories_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "territories_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_stats"
            referencedColumns: ["id"]
          },
        ]
      }
      user_awards: {
        Row: {
          description: string
          earned_at: string
          id: number
          kind: string
          subtitle: string
          title: string
          user_id: string
        }
        Insert: {
          description: string
          earned_at?: string
          id?: never
          kind: string
          subtitle: string
          title: string
          user_id: string
        }
        Update: {
          description?: string
          earned_at?: string
          id?: never
          kind?: string
          subtitle?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_awards_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_awards_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_stats"
            referencedColumns: ["id"]
          },
        ]
      }
      user_achievements: {
        Row: {
          achievement_key: string
          unlocked_at: string
          user_id: string
        }
        Insert: {
          achievement_key: string
          unlocked_at?: string
          user_id: string
        }
        Update: {
          achievement_key?: string
          unlocked_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_ui_state: {
        Row: {
          key: string
          updated_at: string
          user_id: string
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          user_id?: string
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          user_id?: string
          value?: Json
        }
        Relationships: [
          {
            foreignKeyName: "user_ui_state_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      territory_shares: {
        Row: {
          joined_at: string
          territory_id: string
          user_id: string
        }
        Insert: {
          joined_at?: string
          territory_id: string
          user_id: string
        }
        Update: {
          joined_at?: string
          territory_id?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      profiles_with_stats: {
        Row: {
          avatar_url: string | null
          bio: string | null
          birth_date: string | null
          can_add_catch_from_gallery: boolean | null
          can_add_catch_manually: boolean | null
          can_block_users: boolean | null
          can_moderate_reports: boolean | null
          can_review_panoramas: boolean | null
          can_view_stats: boolean | null
          can_view_limits: boolean | null
          can_message_players: boolean | null
          can_view_all_users: boolean | null
          catches_count: number | null
          city: string | null
          clan_crest: Json | null
          clan_id: number | null
          clan_name: string | null
          clan_role: string | null
          coins: number | null
          created_at: string | null
          display_name: string | null
          equipped_frame: string | null
          equipped_name_style: string | null
          equipped_skin: string | null
          followers_count: number | null
          following_count: number | null
          gender: string | null
          height_cm: number | null
          hero_bg: string | null
          id: string | null
          is_admin: boolean | null
          is_blocked: boolean | null
          is_super_admin: boolean | null
          location: string | null
          onboarding_completed: boolean | null
          public_id: string | null
          territories_count: number | null
          territory_color: string | null
          weight_kg: number | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          birth_date?: never
          can_add_catch_from_gallery?: never
          can_add_catch_manually?: never
          can_block_users?: never
          can_moderate_reports?: never
          can_review_panoramas?: never
          can_view_stats?: never
          can_view_limits?: never
          can_message_players?: never
          can_view_all_users?: never
          catches_count?: never
          city?: string | null
          coins?: never
          created_at?: string | null
          display_name?: string | null
          equipped_frame?: string | null
          equipped_name_style?: string | null
          equipped_skin?: string | null
          followers_count?: never
          following_count?: never
          gender?: never
          height_cm?: never
          hero_bg?: string | null
          id?: string | null
          is_admin?: boolean | null
          is_blocked?: boolean | null
          is_super_admin?: boolean | null
          location?: string | null
          onboarding_completed?: boolean | null
          public_id?: string | null
          territories_count?: never
          territory_color?: string | null
          weight_kg?: never
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          birth_date?: never
          can_add_catch_from_gallery?: never
          can_add_catch_manually?: never
          can_block_users?: never
          can_moderate_reports?: never
          can_review_panoramas?: never
          can_view_stats?: never
          can_view_limits?: never
          can_message_players?: never
          can_view_all_users?: never
          catches_count?: never
          city?: string | null
          coins?: never
          created_at?: string | null
          display_name?: string | null
          equipped_frame?: string | null
          equipped_name_style?: string | null
          equipped_skin?: string | null
          followers_count?: never
          following_count?: never
          gender?: never
          height_cm?: never
          hero_bg?: string | null
          id?: string | null
          is_admin?: boolean | null
          is_blocked?: boolean | null
          is_super_admin?: boolean | null
          location?: string | null
          onboarding_completed?: boolean | null
          public_id?: string | null
          territories_count?: never
          territory_color?: string | null
          weight_kg?: never
        }
        Relationships: []
      }
      territories_with_stats: {
        Row: {
          catch_count: number | null
          claimed_at: string | null
          corners: Json | null
          created_at: string | null
          id: string | null
          is_deleted: boolean | null
          kind: Database["public"]["Enums"]["territory_kind"] | null
          kind_changed_at: string | null
          last_catch_at: string | null
          lat: number | null
          lng: number | null
          co_holders: Json | null
          capturer_id: string | null
          hot_until: string | null
          legend_id: string | null
          defense: number | null
          owner_clan_crest: Json | null
          owner_clan_id: number | null
          owner_clan_name: string | null
          owner_avatar_url: string | null
          owner_display_name: string | null
          owner_id: string | null
          shield_until: string | null
          owner_equipped_skin: string | null
          owner_territory_color: string | null
          touched: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "territories_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "territories_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles_with_stats"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      report_client_error: { Args: { p_context: string; p_message: string }; Returns: undefined }
      get_clan_chest: { Args: { p_clan_id: number }; Returns: Json }
      get_clan_race: { Args: { p_city: string }; Returns: Json }
      get_clan_eligibility: { Args: Record<string, never>; Returns: Json }
      check_clan_name: { Args: { p_name: string }; Returns: string | null }
      create_clan: {
        Args: { p_name: string; p_motto: string | null; p_crest: Json; p_background: string; p_join_type: string; p_min_sectors: number }
        Returns: number
      }
      join_clan: { Args: { p_clan_id: number; p_invite_code?: string }; Returns: string }
      get_clan_invite_code: { Args: { p_clan_id: number }; Returns: string | null }
      admin_set_clan_extra_slots: { Args: { p_clan_id: number; p_extra: number }; Returns: number }
      cancel_clan_join_request: { Args: { p_clan_id: number }; Returns: undefined }
      leave_clan: { Args: { p_clan_id?: number | null }; Returns: undefined }
      kick_clan_member: { Args: { p_user_id: string; p_clan_id?: number | null }; Returns: undefined }
      set_clan_member_role: { Args: { p_user_id: string; p_role: string; p_clan_id?: number | null }; Returns: undefined }
      respond_clan_join_request: { Args: { p_user_id: string; p_accept: boolean; p_clan_id?: number | null }; Returns: undefined }
      invite_to_clan: { Args: { p_user_id: string; p_clan_id?: number | null }; Returns: undefined }
      get_clan_badges: { Args: { p_city: string }; Returns: { user_id: string; clan_id: number; clan_name: string; crest: Json }[] }
      get_clan_chat: {
        Args: { p_clan_id: number; p_before_id?: number | null; p_limit?: number }
        Returns: {
          id: number
          user_id: string | null
          display_name: string | null
          avatar_url: string | null
          name_style: string | null
          role: string | null
          body: string
          created_at: string
        }[]
      }
      post_clan_message: { Args: { p_clan_id: number; p_body: string }; Returns: Json }
      admin_get_text_moderation_log: {
        Args: { p_limit?: number; p_before_id?: number | null }
        Returns: {
          id: number
          user_id: string
          display_name: string | null
          avatar_url: string | null
          context: string
          reason: string
          body: string | null
          created_at: string
          muted_until: string | null
        }[]
      }
      admin_unmute_user: { Args: { p_user_id: string }; Returns: undefined }
      get_share_preview: { Args: { p_kind: string; p_key: string }; Returns: Json }
      claim_referral: { Args: { p_ref: string; p_source?: string | null }; Returns: Json }
      set_signup_source: { Args: { p_source: string }; Returns: Json }
      get_city_feed: {
        Args: { p_city: string; p_limit?: number }
        Returns: {
          catch_id: number
          user_id: string
          display_name: string | null
          avatar_url: string | null
          territory_id: string
          territory_kind: Database['public']['Enums']['territory_kind'] | null
          species_name: string | null
          species_category: string | null
          length_cm: number | null
          weight_kg: number | null
          photo_url: string | null
          caught_at: string
          claimed: boolean
        }[]
      }
      delete_clan_message: { Args: { p_message_id: number }; Returns: undefined }
      mark_clan_chat_read: { Args: { p_clan_id: number }; Returns: undefined }
      get_clan_chat_summary: { Args: { p_clan_id: number }; Returns: Json }
      decline_clan_invite: { Args: { p_clan_id: number }; Returns: undefined }
      update_clan: {
        Args: {
          p_name: string | null
          p_motto: string | null
          p_announcement: string | null
          p_crest: Json
          p_background: string
          p_join_type: string
          p_min_sectors: number
          p_clan_id?: number | null
        }
        Returns: undefined
      }
      list_clans: {
        Args: { p_city: string; p_query?: string | null }
        Returns: {
          id: number
          name: string
          motto: string | null
          crest: Json
          background: string
          level: number
          trophies: number
          members: number
          capacity: number
          join_type: string
          min_sectors: number
          sectors_held: number
        }[]
      }
      get_clan: { Args: { p_clan_id: number }; Returns: Json }
      get_my_clan_invites: {
        Args: Record<string, never>
        Returns: { clan_id: number; name: string; crest: Json; invited_by_name: string | null; created_at: string }[]
      }
      post_comment: {
        Args: { p_catch_id: number; p_body: string; p_parent_id?: number | null }
        Returns: Json
      }
      delete_comment: { Args: { p_comment_id: number }; Returns: undefined }
      report_comment: { Args: { p_comment_id: number; p_reason: string }; Returns: undefined }
      get_catch_comments: {
        Args: { p_catch_id: number }
        Returns: {
          id: number
          parent_id: number | null
          user_id: string
          display_name: string
          avatar_url: string | null
          equipped_name_style: string | null
          reply_to_user_id: string | null
          reply_to_name: string | null
          body: string | null
          created_at: string
          deleted: boolean
          clan_crest: Json | null
          clan_name: string | null
        }[]
      }
      admin_get_comment_reports: {
        Args: Record<string, never>
        Returns: {
          comment_id: number
          catch_id: number
          body: string
          author_id: string
          author_name: string
          report_count: number
          reasons: string[]
          last_reported_at: string
        }[]
      }
      admin_dismiss_comment_reports: { Args: { p_comment_id: number }; Returns: undefined }
      admin_add_territory: {
        Args: {
          p_corners: Json
          p_id: string
          p_kind: string
          p_lat: number
          p_lng: number
        }
        Returns: undefined
      }
      admin_delete_catch: { Args: { p_catch_id: number }; Returns: undefined }
      admin_move_catch: { Args: { p_catch_id: number; p_territory_id: string }; Returns: Json }
      admin_edit_catch: { Args: { p_catch_id: number; p_species: string; p_length_cm: number | null; p_weight_kg: number | null }; Returns: Json }
      get_clan_war_candidates: { Args: { p_clan_id?: number }; Returns: Json }
      add_clan_war_players: { Args: { p_clan_id: number; p_user_ids: string[] }; Returns: Json }
      start_clan_war: { Args: { p_clan_id: number; p_user_ids: string[] }; Returns: Json }
      edit_my_catch: { Args: { p_catch_id: number; p_length_cm: number | null; p_weight_kg: number | null; p_bait: string | null; p_method: string | null; p_species?: string }; Returns: Json }
      admin_delete_territory: {
        Args: { p_territory_id: string }
        Returns: undefined
      }
      admin_delete_user: { Args: { p_user_id: string }; Returns: undefined }
      admin_moderate_clan: {
        Args: { p_clan_id: number; p_action: string }
        Returns: undefined
      }
      admin_set_territory_kind: {
        Args: { p_territory_id: string; p_kind: string; p_lat?: number; p_lng?: number }
        Returns: undefined
      }
      admin_dismiss_report: {
        Args: { p_report_id: number }
        Returns: undefined
      }
      admin_post_announcement: {
        Args: {
          p_body: string
          p_broadcast_telegram?: boolean
          p_button_label?: string
          p_button_url?: string
          p_photo_url?: string
        }
        Returns: undefined
      }
      admin_set_admin: {
        Args: {
          p_can_add_catch_from_gallery?: boolean
          p_can_add_catch_manually?: boolean
          p_can_block_users?: boolean
          p_can_moderate_reports?: boolean
          p_can_review_panoramas?: boolean
          p_can_view_stats?: boolean
          p_can_view_limits?: boolean
          p_can_message_players?: boolean
          p_can_view_all_users?: boolean
          p_is_admin: boolean
          p_user_id: string
        }
        Returns: undefined
      }
      admin_set_blocked: {
        Args: { p_blocked: boolean; p_user_id: string }
        Returns: undefined
      }
      admin_get_freeze: {
        Args: { p_user_id: string }
        Returns: Json
      }
      admin_unfreeze: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      admin_set_public_id: {
        Args: { p_public_id: string; p_user_id: string }
        Returns: undefined
      }
      admin_grant_coins: {
        Args: { p_user_id: string; p_amount: number }
        Returns: undefined
      }
      admin_get_user_inventory: {
        Args: { p_user_id: string }
        Returns: {
          kind: string
          item_id: string
          active_buff_id: number | null
          label: string
          price: number
          expires_at: string | null
        }[]
      }
      admin_get_user_coin_transactions: {
        Args: { p_user_id: string }
        Returns: {
          id: number
          amount: number
          reason: string
          label: string
          created_at: string
        }[]
      }
      admin_refund_shop_item: {
        Args: { p_user_id: string; p_item_id: string }
        Returns: undefined
      }
      admin_refund_buff: {
        Args: { p_user_id: string; p_active_buff_id: number }
        Returns: undefined
      }
      buy_shop_item: { Args: { p_item_id: string }; Returns: undefined }
      equip_shop_item: { Args: { p_item_id: string | null; p_category?: string }; Returns: undefined }
      sync_my_achievements: { Args: Record<string, never>; Returns: undefined }
      log_challenge_event: {
        Args: { p_catch_id?: number | null; p_event_type: string; p_territory_id?: string | null }
        Returns: undefined
      }
      sync_my_challenges: {
        Args: { p_city: string; p_timezone: string }
        Returns: {
          id: number
          challenge_id: string
          name: string
          description: string
          tier: string
          coin_reward: number
          target: number
          progress: number
          completed_at: string | null
        }[]
      }
      get_my_challenge_week_state: {
        Args: { p_timezone: string }
        Returns: { swap_used: boolean; extra_slot_bought: boolean; slot_count: number; week_ends_at: string }[]
      }
      get_my_other_city_challenges: { Args: { p_city: string }; Returns: string | null }
      swap_challenge: { Args: { p_user_challenge_id: number; p_city: string }; Returns: undefined }
      buy_extra_challenge: { Args: { p_city: string; p_timezone: string }; Returns: undefined }
      buy_shield: { Args: { p_territory_id: string }; Returns: undefined }
      activate_buff: { Args: { p_buff_id: string }; Returns: undefined }
      create_telegram_link_token: { Args: Record<string, never>; Returns: string }
      get_slot_state: { Args: Record<string, never>; Returns: Json }
      get_geo_today: { Args: Record<string, never>; Returns: Json }
      get_geo_sector: { Args: { p_territory_id: string }; Returns: Json }
      submit_geo_guess: { Args: { p_territory_id: string }; Returns: Json }
      get_geo_board: {
        Args: Record<string, never>
        Returns: { user_id: string; display_name: string | null; avatar_url: string | null; equipped_frame: string | null; territory_id: string; correct: boolean; distance_m: number; coins: number; is_me: boolean }[]
      }
      admin_geo_list: {
        Args: { p_status: string }
        Returns: {
          id: number
          city: string
          lat: number
          lng: number
          territory_id: string | null
          image_path: string
          heading: number
          north: number
          source: string
          source_id: string | null
          author: string | null
          captured_at: string | null
          status: string
          shown: number
          last_shown: string | null
          quality: number | null
          water_m: number | null
          next_day: string | null
        }[]
      }
      admin_geo_review: { Args: { p_id: number; p_status: string; p_heading?: number }; Returns: undefined }
      admin_geo_plan: {
        Args: { p_city: string; p_days?: number }
        Returns: { day: string; panorama_id: number | null; image_path: string | null; territory_id: string | null; heading: number | null; locked: boolean }[]
      }
      admin_geo_set_day: { Args: { p_city: string; p_day: string; p_panorama_id: number | null }; Returns: undefined }
      admin_geo_fill: { Args: { p_city: string; p_days?: number }; Returns: number }
      get_daily_reward_state: { Args: Record<string, never>; Returns: Json }
      claim_daily_reward: { Args: Record<string, never>; Returns: Json }
      get_treasury: { Args: Record<string, never>; Returns: Json }
      get_sector_insights: { Args: { p_territory_id: string }; Returns: Json }
      get_city_week_recap: { Args: { p_city: string; p_week_offset?: number; p_user?: string }; Returns: Json }
      queue_bite_forecast: { Args: { p_city: string; p_for_date: string; p_score: number; p_from: string; p_to: string }; Returns: number }
      queue_sector_forecast: { Args: { p_city: string; p_for_date: string; p_items: Json }; Returns: number }
      onboarding_due: { Args: { p_limit?: number }; Returns: { chat_id: number; user_id: string | null; step: string; city: string | null; name: string | null; data: Json }[] }
      get_first_steps: { Args: Record<string, never>; Returns: Json }
      create_support_ticket: { Args: { p_body: string; p_photo_path?: string }; Returns: number }
      request_city: { Args: { p_city: string }; Returns: number }
      add_support_message: { Args: { p_ticket_id: number; p_body: string; p_photo_path?: string }; Returns: number }
      answer_support_ticket: { Args: { p_ticket_id: number; p_admin_telegram: number; p_body: string }; Returns: string }
      admin_send_support_message: { Args: { p_user_id: string; p_body: string; p_ticket_id?: number; p_photo_path?: string }; Returns: number }
      admin_get_support_chat: { Args: { p_user_id: string }; Returns: Json }
      can_message_players: { Args: Record<string, never>; Returns: boolean }
      claim_first_steps: { Args: Record<string, never>; Returns: Json }
      log_app_events: { Args: { p_device: string; p_session: string; p_events: Json }; Returns: number }
      get_app_stats: { Args: { p_days?: number; p_tz?: string }; Returns: Json }
      get_service_limits: { Args: Record<string, never>; Returns: Json }
      get_maintenance: { Args: Record<string, never>; Returns: Json }
      admin_set_maintenance: { Args: { p_enabled: boolean; p_message?: string | null }; Returns: Json }
      get_app_stats_range: { Args: { p_from?: string | null; p_to?: string | null; p_bucket?: string; p_tz?: string }; Returns: Json }
      collect_treasury: { Args: Record<string, never>; Returns: Json }
      spin_slots: { Args: Record<string, never>; Returns: Json }
      admin_slot_spins: { Args: { p_user_id: string }; Returns: Json }
      admin_grant_spins: { Args: { p_user_id: string; p_amount: number }; Returns: number }
      admin_gift: { Args: { p_user_ids: string[] | null; p_coins: number; p_spins: number; p_note?: string }; Returns: number }
      use_free_shield: { Args: { p_territory_id: string }; Returns: undefined }
      mark_notifications_read: { Args: Record<string, never>; Returns: undefined }
      notification_deliver_after_from: { Args: { p_city: string; p_from: string }; Returns: string }
      my_telegram_notification_state: {
        Args: Record<string, never>
        Returns: {
          linked: boolean
          bot_started: boolean
          enabled: boolean
          unreachable: boolean
        }[]
      }
      set_telegram_notifications: { Args: { p_enabled: boolean }; Returns: undefined }
      confirm_catch: {
        Args: {
          p_bait?: string
          p_caught_at?: string
          p_length_cm?: number
          p_method?: string
          p_photo_url: string
          p_species: string
          p_territory_id: string
          p_weight_kg?: number
        }
        Returns: { species_coins: number; capture_coins: number; clan_support: boolean; late?: boolean; attacked?: boolean; defense?: number }[]
      }
      get_admin_permissions: {
        Args: { p_user_id: string }
        Returns: {
          can_add_catch_from_gallery: boolean
          can_add_catch_manually: boolean
          can_block_users: boolean
          can_moderate_reports: boolean
          can_review_panoramas: boolean
          can_view_stats: boolean
          can_view_limits: boolean
          can_message_players: boolean
          can_view_all_users: boolean
          is_admin: boolean
        }[]
      }
      get_report_deletion_count: {
        Args: { p_user_id: string }
        Returns: number
      }
      get_weekly_leaderboard: {
        Args: {
          p_city_prefix?: string
          p_friends_only?: boolean
          p_limit?: number
          p_timezone?: string
          p_week_offset?: number
        }
        Returns: {
          avatar_url: string
          catches_this_week: number
          display_name: string
          rank: number
          sectors_this_week: number
          user_id: string
        }[]
      }
    }
    Enums: {
      territory_kind: "sea" | "river" | "stream" | "lake" | "pond"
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
      territory_kind: ["sea", "river", "stream", "lake", "pond"],
    },
  },
} as const
