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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      account_deletion_requests: {
        Row: {
          client_id: string | null
          created_at: string
          handled_at: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          handled_at?: string | null
          id?: string
          user_id: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          handled_at?: string | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_deletion_requests_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_deletion_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      agenda_feeds: {
        Row: {
          created_at: string
          scope: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          scope?: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          scope?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      calendar_attendees: {
        Row: {
          created_at: string
          event_id: string
          invited_by: string | null
          seen_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          invited_by?: string | null
          seen_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          invited_by?: string | null
          seen_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_attendees_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "calendar_events"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_events: {
        Row: {
          created_at: string
          created_by: string | null
          end_date: string
          end_time: string | null
          id: string
          kind: string
          location: string | null
          notes: string | null
          person_id: string | null
          start_date: string
          start_time: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          end_date: string
          end_time?: string | null
          id?: string
          kind?: string
          location?: string | null
          notes?: string | null
          person_id?: string | null
          start_date: string
          start_time?: string | null
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          end_date?: string
          end_time?: string | null
          id?: string
          kind?: string
          location?: string | null
          notes?: string | null
          person_id?: string | null
          start_date?: string
          start_time?: string | null
          title?: string
        }
        Relationships: []
      }
      chat_members: {
        Row: {
          joined_at: string
          last_read_at: string
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          joined_at?: string
          last_read_at?: string
          room_id: string
          user_id: string
        }
        Update: {
          joined_at?: string
          last_read_at?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_members_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "chat_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          body: string
          created_at: string
          edited_at: string | null
          id: string
          image_path: string | null
          mentions: string[]
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          image_path?: string | null
          mentions?: string[]
          room_id: string
          user_id?: string
        }
        Update: {
          body?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          image_path?: string | null
          mentions?: string[]
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "chat_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_notifications: {
        Row: {
          actor_id: string | null
          created_at: string
          id: string
          kind: string
          message_id: string | null
          preview: string
          read_at: string | null
          recipient_id: string
          room_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: string
          kind: string
          message_id?: string | null
          preview?: string
          read_at?: string | null
          recipient_id: string
          room_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          message_id?: string | null
          preview?: string
          read_at?: string | null
          recipient_id?: string
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_notifications_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_notifications_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "chat_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_rooms: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          kind: string
          name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          name?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          name?: string | null
        }
        Relationships: []
      }
      client_chat_messages: {
        Row: {
          attachment_name: string | null
          attachment_path: string | null
          attachment_size: number | null
          attachment_type: string | null
          body: string
          client_id: string
          created_at: string
          from_hibe: boolean
          id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          attachment_type?: string | null
          body: string
          client_id: string
          created_at?: string
          from_hibe?: boolean
          id?: string
          sender_id?: string
        }
        Update: {
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          attachment_type?: string | null
          body?: string
          client_id?: string
          created_at?: string
          from_hibe?: boolean
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_chat_messages_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_chat_reads: {
        Row: {
          client_id: string
          last_read_at: string
          side: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          last_read_at?: string
          side: string
        }
        Update: {
          client_id?: string
          last_read_at?: string
          side?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_chat_reads_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_internal_notes: {
        Row: {
          body: string
          client_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string
          client_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          body?: string
          client_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_internal_notes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_internal_notes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      client_invite_links: {
        Row: {
          client_id: string
          created_at: string
          created_by: string
          expires_at: string
          id: string
          max_uses: number
          revoked_at: string | null
          token: string
          used_count: number
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          max_uses?: number
          revoked_at?: string | null
          token: string
          used_count?: number
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          max_uses?: number
          revoked_at?: string | null
          token?: string
          used_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "client_invite_links_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_month_notes: {
        Row: {
          author_id: string
          body: string
          client_id: string
          created_at: string
          id: string
          month: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body: string
          client_id: string
          created_at?: string
          id?: string
          month: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          client_id?: string
          created_at?: string
          id?: string
          month?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_month_notes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_notification_reads: {
        Row: {
          notification_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          notification_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          notification_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_notification_reads_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "client_notifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_notification_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      client_notifications: {
        Row: {
          actor_id: string | null
          client_id: string
          comment_id: string | null
          created_at: string
          id: string
          item_id: string | null
          kind: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          client_id: string
          comment_id?: string | null
          created_at?: string
          id?: string
          item_id?: string | null
          kind: string
          subject?: string
        }
        Update: {
          actor_id?: string | null
          client_id?: string
          comment_id?: string | null
          created_at?: string
          id?: string
          item_id?: string | null
          kind?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_notifications_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_notifications_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "video_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_notifications_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "video_items"
            referencedColumns: ["id"]
          },
        ]
      }
      client_push_tickets: {
        Row: {
          claimed_at: string | null
          client_id: string
          created_at: string
          detail: string | null
          id: string
          kind: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          client_id: string
          created_at?: string
          detail?: string | null
          id?: string
          kind: string
        }
        Update: {
          claimed_at?: string | null
          client_id?: string
          created_at?: string
          detail?: string | null
          id?: string
          kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_push_tickets_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          archived_at: string | null
          brief: string | null
          capcut_style: string | null
          created_at: string
          id: string
          logo_url: string | null
          metricool_blog_id: string | null
          metricool_brand_label: string | null
          monthly_video_target: number | null
          name: string
          tiktok_handle: string | null
          video_only: boolean
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          brief?: string | null
          capcut_style?: string | null
          created_at?: string
          id?: string
          logo_url?: string | null
          metricool_blog_id?: string | null
          metricool_brand_label?: string | null
          monthly_video_target?: number | null
          name: string
          tiktok_handle?: string | null
          video_only?: boolean
        }
        Update: {
          archived_at?: string | null
          brief?: string | null
          capcut_style?: string | null
          created_at?: string
          id?: string
          logo_url?: string | null
          metricool_blog_id?: string | null
          metricool_brand_label?: string | null
          monthly_video_target?: number | null
          name?: string
          tiktok_handle?: string | null
          video_only?: boolean
        }
        Relationships: []
      }
      closed_shoot_days: {
        Row: {
          client_id: string
          closed_at: string
          closed_by: string | null
          shoot_date: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          closed_at?: string
          closed_by?: string | null
          shoot_date: string
        }
        Update: {
          client_id?: string
          closed_at?: string
          closed_by?: string | null
          shoot_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "closed_shoot_days_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      content_moment_comments: {
        Row: {
          created_at: string
          id: string
          moment_id: string
          text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          moment_id: string
          text: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          moment_id?: string
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_moment_comments_moment_id_fkey"
            columns: ["moment_id"]
            isOneToOne: false
            referencedRelation: "content_moments"
            referencedColumns: ["id"]
          },
        ]
      }
      content_moments: {
        Row: {
          attendees: string[]
          client_id: string
          created_at: string
          date: string | null
          id: string
          location: string | null
          notes: string | null
          requested_by: string | null
          script: string | null
          show_crew_to_client: boolean
          start_time: string | null
          status: string
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          attendees?: string[]
          client_id: string
          created_at?: string
          date?: string | null
          id?: string
          location?: string | null
          notes?: string | null
          requested_by?: string | null
          script?: string | null
          show_crew_to_client?: boolean
          start_time?: string | null
          status?: string
          title: string
          type?: string
        }
        Update: {
          attendees?: string[]
          client_id?: string
          created_at?: string
          date?: string | null
          id?: string
          location?: string | null
          notes?: string | null
          requested_by?: string | null
          script?: string | null
          show_crew_to_client?: boolean
          start_time?: string | null
          status?: string
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_moments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_stats: {
        Row: {
          client_id: string
          created_at: string
          date: string
          followers: number | null
          followers_gained: number | null
          followers_lost: number | null
          id: string
          interactions: number | null
          network: string
          posts: number | null
          reach: number | null
          views: number | null
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          date: string
          followers?: number | null
          followers_gained?: number | null
          followers_lost?: number | null
          id?: string
          interactions?: number | null
          network: string
          posts?: number | null
          reach?: number | null
          views?: number | null
        }
        Update: {
          client_id?: string
          created_at?: string
          date?: string
          followers?: number | null
          followers_gained?: number | null
          followers_lost?: number | null
          id?: string
          interactions?: number | null
          network?: string
          posts?: number | null
          reach?: number | null
          views?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "daily_stats_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      edits: {
        Row: {
          client_id: string
          created_at: string
          created_by: string | null
          deadline: string | null
          drive_link: string | null
          editor_id: string | null
          id: string
          moment_id: string | null
          notes: string | null
          planned_date: string | null
          script_id: string | null
          shoot_date: string | null
          status: string
          title: string
          updated_at: string
          video_item_id: string | null
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          created_by?: string | null
          deadline?: string | null
          drive_link?: string | null
          editor_id?: string | null
          id?: string
          moment_id?: string | null
          notes?: string | null
          planned_date?: string | null
          script_id?: string | null
          shoot_date?: string | null
          status?: string
          title: string
          updated_at?: string
          video_item_id?: string | null
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string | null
          deadline?: string | null
          drive_link?: string | null
          editor_id?: string | null
          id?: string
          moment_id?: string | null
          notes?: string | null
          planned_date?: string | null
          script_id?: string | null
          shoot_date?: string | null
          status?: string
          title?: string
          updated_at?: string
          video_item_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "edits_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edits_moment_id_fkey"
            columns: ["moment_id"]
            isOneToOne: false
            referencedRelation: "content_moments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edits_script_id_fkey"
            columns: ["script_id"]
            isOneToOne: false
            referencedRelation: "scripts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "edits_video_item_id_fkey"
            columns: ["video_item_id"]
            isOneToOne: false
            referencedRelation: "video_items"
            referencedColumns: ["id"]
          },
        ]
      }
      hibe_notifications: {
        Row: {
          actor_id: string | null
          client_id: string
          created_at: string
          edit_id: string | null
          id: string
          item_id: string | null
          kind: string
          moment_id: string | null
          read_at: string | null
          recipient_id: string | null
          video_title: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          client_id: string
          created_at?: string
          edit_id?: string | null
          id?: string
          item_id?: string | null
          kind: string
          moment_id?: string | null
          read_at?: string | null
          recipient_id?: string | null
          video_title: string
        }
        Update: {
          actor_id?: string | null
          client_id?: string
          created_at?: string
          edit_id?: string | null
          id?: string
          item_id?: string | null
          kind?: string
          moment_id?: string | null
          read_at?: string | null
          recipient_id?: string | null
          video_title?: string
        }
        Relationships: [
          {
            foreignKeyName: "hibe_notifications_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hibe_notifications_edit_id_fkey"
            columns: ["edit_id"]
            isOneToOne: false
            referencedRelation: "edits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hibe_notifications_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "video_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hibe_notifications_moment_id_fkey"
            columns: ["moment_id"]
            isOneToOne: false
            referencedRelation: "content_moments"
            referencedColumns: ["id"]
          },
        ]
      }
      library_files: {
        Row: {
          category: string
          client_id: string
          created_at: string
          description: string | null
          file_name: string
          id: string
          mime_type: string | null
          size_bytes: number | null
          storage_path: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          client_id: string
          created_at?: string
          description?: string | null
          file_name: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          category?: string
          client_id?: string
          created_at?: string
          description?: string | null
          file_name?: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "library_files_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      moment_crew: {
        Row: {
          created_at: string
          created_by: string | null
          moment_id: string
          role: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          moment_id: string
          role?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          moment_id?: string
          role?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "moment_crew_moment_id_fkey"
            columns: ["moment_id"]
            isOneToOne: false
            referencedRelation: "content_moments"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles_settings: {
        Row: {
          full_name: string | null
          notify_new_video: boolean
          phone: string | null
          tour_seen_at: string | null
          updated_at: string
          user_id: string
          weather_lat: number
          weather_location: string
          weather_lon: number
        }
        ComputedFields: never
        Insert: {
          full_name?: string | null
          notify_new_video?: boolean
          phone?: string | null
          tour_seen_at?: string | null
          updated_at?: string
          user_id: string
          weather_lat?: number
          weather_location?: string
          weather_lon?: number
        }
        Update: {
          full_name?: string | null
          notify_new_video?: boolean
          phone?: string | null
          tour_seen_at?: string | null
          updated_at?: string
          user_id?: string
          weather_lat?: number
          weather_location?: string
          weather_lon?: number
        }
        Relationships: []
      }
      push_devices: {
        Row: {
          bundle_id: string
          created_at: string
          id: string
          last_seen_at: string
          platform: string
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bundle_id: string
          created_at?: string
          id?: string
          last_seen_at?: string
          platform: string
          token: string
          user_id: string
        }
        Update: {
          bundle_id?: string
          created_at?: string
          id?: string
          last_seen_at?: string
          platform?: string
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      push_prefs: {
        Row: {
          chat: boolean
          milestone: boolean
          moment: boolean
          monthly: boolean
          new_video: boolean
          post: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chat?: boolean
          milestone?: boolean
          moment?: boolean
          monthly?: boolean
          new_video?: boolean
          post?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          chat?: boolean
          milestone?: boolean
          moment?: boolean
          monthly?: boolean
          new_video?: boolean
          post?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_prefs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      push_tickets: {
        Row: {
          created_at: string
          id: string
          item_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_id: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_tickets_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "video_items"
            referencedColumns: ["id"]
          },
        ]
      }
      review_events: {
        Row: {
          action: string
          created_at: string
          id: string
          note: string | null
          review_item_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          note?: string | null
          review_item_id: string
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          note?: string | null
          review_item_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "review_events_review_item_id_fkey"
            columns: ["review_item_id"]
            isOneToOne: false
            referencedRelation: "review_items"
            referencedColumns: ["id"]
          },
        ]
      }
      review_items: {
        Row: {
          caption: string | null
          client_id: string
          created_at: string
          created_by: string | null
          external_link: string | null
          id: string
          metricool_post_id: string | null
          metricool_post_uuid: string | null
          networks: string[]
          planned_date: string | null
          source: string
          status: string
          storage_path: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          client_id: string
          created_at?: string
          created_by?: string | null
          external_link?: string | null
          id?: string
          metricool_post_id?: string | null
          metricool_post_uuid?: string | null
          networks?: string[]
          planned_date?: string | null
          source?: string
          status?: string
          storage_path?: string | null
          title: string
        }
        Update: {
          caption?: string | null
          client_id?: string
          created_at?: string
          created_by?: string | null
          external_link?: string | null
          id?: string
          metricool_post_id?: string | null
          metricool_post_uuid?: string | null
          networks?: string[]
          planned_date?: string | null
          source?: string
          status?: string
          storage_path?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_items_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      scripts: {
        Row: {
          body: string
          client_id: string
          created_at: string
          created_by: string | null
          id: string
          link: string | null
          moment_id: string | null
          shared_with_client: boolean
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          client_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          link?: string | null
          moment_id?: string | null
          shared_with_client?: boolean
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          client_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          link?: string | null
          moment_id?: string | null
          shared_with_client?: boolean
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "scripts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scripts_moment_id_fkey"
            columns: ["moment_id"]
            isOneToOne: false
            referencedRelation: "content_moments"
            referencedColumns: ["id"]
          },
        ]
      }
      social_post_video_links: {
        Row: {
          created_at: string
          created_by: string | null
          edit_id: string | null
          id: string
          post_date: string
          social_client_id: string
          video_item_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          edit_id?: string | null
          id?: string
          post_date: string
          social_client_id: string
          video_item_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          edit_id?: string | null
          id?: string
          post_date?: string
          social_client_id?: string
          video_item_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "social_post_video_links_edit_id_fkey"
            columns: ["edit_id"]
            isOneToOne: false
            referencedRelation: "edits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_post_video_links_video_item_id_fkey"
            columns: ["video_item_id"]
            isOneToOne: false
            referencedRelation: "video_items"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_runs: {
        Row: {
          client_id: string
          days_count: number | null
          error: string | null
          finished_at: string | null
          id: string
          mode: string | null
          started_at: string
          status: string
          videos_count: number | null
        }
        ComputedFields: never
        Insert: {
          client_id: string
          days_count?: number | null
          error?: string | null
          finished_at?: string | null
          id?: string
          mode?: string | null
          started_at?: string
          status?: string
          videos_count?: number | null
        }
        Update: {
          client_id?: string
          days_count?: number | null
          error?: string | null
          finished_at?: string | null
          id?: string
          mode?: string | null
          started_at?: string
          status?: string
          videos_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sync_runs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assignee_id: string
          client_id: string | null
          created_at: string
          created_by: string | null
          done_at: string | null
          due_date: string | null
          due_time: string | null
          id: string
          moment_id: string | null
          notes: string | null
          title: string
          video_item_id: string | null
        }
        ComputedFields: never
        Insert: {
          assignee_id: string
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          due_date?: string | null
          due_time?: string | null
          id?: string
          moment_id?: string | null
          notes?: string | null
          title: string
          video_item_id?: string | null
        }
        Update: {
          assignee_id?: string
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          due_date?: string | null
          due_time?: string | null
          id?: string
          moment_id?: string | null
          notes?: string | null
          title?: string
          video_item_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tasks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_moment_id_fkey"
            columns: ["moment_id"]
            isOneToOne: false
            referencedRelation: "content_moments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_video_item_id_fkey"
            columns: ["video_item_id"]
            isOneToOne: false
            referencedRelation: "video_items"
            referencedColumns: ["id"]
          },
        ]
      }
      team_push_prefs: {
        Row: {
          assigned: boolean
          client_chat: boolean
          client_video: boolean
          internal_review: boolean
          quiet: boolean
          quiet_from: string
          quiet_to: string
          quiet_weekend: boolean
          request: boolean
          shoot_change: boolean
          shoot_reminder: boolean
          team_chat: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned?: boolean
          client_chat?: boolean
          client_video?: boolean
          internal_review?: boolean
          quiet?: boolean
          quiet_from?: string
          quiet_to?: string
          quiet_weekend?: boolean
          request?: boolean
          shoot_change?: boolean
          shoot_reminder?: boolean
          team_chat?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned?: boolean
          client_chat?: boolean
          client_video?: boolean
          internal_review?: boolean
          quiet?: boolean
          quiet_from?: string
          quiet_to?: string
          quiet_weekend?: boolean
          request?: boolean
          shoot_change?: boolean
          shoot_reminder?: boolean
          team_chat?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_push_prefs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      team_push_state: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      team_push_tickets: {
        Row: {
          actor_id: string | null
          bundle_key: string | null
          claimed_at: string | null
          created_at: string
          id: string
          kind: string
          source_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          bundle_key?: string | null
          claimed_at?: string | null
          created_at?: string
          id?: string
          kind: string
          source_id: string
        }
        Update: {
          actor_id?: string | null
          bundle_key?: string | null
          claimed_at?: string | null
          created_at?: string
          id?: string
          kind?: string
          source_id?: string
        }
        Relationships: []
      }
      team_roles: {
        Row: {
          role: string
          updated_at: string
          updated_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          role?: string
          updated_at?: string
          updated_by?: string | null
          user_id: string
        }
        Update: {
          role?: string
          updated_at?: string
          updated_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      users: {
        Row: {
          avatar_url: string | null
          brandid: string | null
          client_id: string | null
          created_at: string
          email: string
          first_name: string | null
          full_name: string | null
          id: string
          job_title: string | null
          last_active_at: string | null
          last_name: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          brandid?: string | null
          client_id?: string | null
          created_at?: string
          email: string
          first_name?: string | null
          full_name?: string | null
          id: string
          job_title?: string | null
          last_active_at?: string | null
          last_name?: string | null
        }
        Update: {
          avatar_url?: string | null
          brandid?: string | null
          client_id?: string | null
          created_at?: string
          email?: string
          first_name?: string | null
          full_name?: string | null
          id?: string
          job_title?: string | null
          last_active_at?: string | null
          last_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "users_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      video_ai_reviews: {
        Row: {
          created_at: string
          created_by: string | null
          error: string | null
          finished_at: string | null
          id: string
          item_id: string
          status: string
          suggestions: NonNullable<Json>
          summary: string | null
          version_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          error?: string | null
          finished_at?: string | null
          id?: string
          item_id: string
          status?: string
          suggestions?: NonNullable<Json>
          summary?: string | null
          version_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          error?: string | null
          finished_at?: string | null
          id?: string
          item_id?: string
          status?: string
          suggestions?: NonNullable<Json>
          summary?: string | null
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_ai_reviews_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "video_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_ai_reviews_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "video_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      video_ai_suggestion_feedback: {
        Row: {
          category: string
          client_id: string
          created_at: string
          id: string
          idx: number
          item_id: string
          review_id: string
          text: string
          user_id: string
          verdict: string
        }
        ComputedFields: never
        Insert: {
          category: string
          client_id: string
          created_at?: string
          id?: string
          idx: number
          item_id: string
          review_id: string
          text: string
          user_id?: string
          verdict: string
        }
        Update: {
          category?: string
          client_id?: string
          created_at?: string
          id?: string
          idx?: number
          item_id?: string
          review_id?: string
          text?: string
          user_id?: string
          verdict?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_ai_suggestion_feedback_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_ai_suggestion_feedback_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "video_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_ai_suggestion_feedback_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "video_ai_reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      video_captions: {
        Row: {
          captions: NonNullable<Json>
          created_at: string
          created_by: string | null
          error: string | null
          finished_at: string | null
          hashtags: NonNullable<Json>
          id: string
          item_id: string
          note: string | null
          status: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          captions?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          error?: string | null
          finished_at?: string | null
          hashtags?: NonNullable<Json>
          id?: string
          item_id: string
          note?: string | null
          status?: string
          version_id: string
        }
        Update: {
          captions?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          error?: string | null
          finished_at?: string | null
          hashtags?: NonNullable<Json>
          id?: string
          item_id?: string
          note?: string | null
          status?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_captions_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "video_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_captions_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "video_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      video_comments: {
        Row: {
          created_at: string
          id: string
          internal: boolean
          item_id: string
          kind: string | null
          number: number
          resolved: boolean
          text: string
          time_seconds: number
          user_id: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          internal?: boolean
          item_id: string
          kind?: string | null
          number?: number
          resolved?: boolean
          text: string
          time_seconds?: number
          user_id?: string
          version_id: string
        }
        Update: {
          created_at?: string
          id?: string
          internal?: boolean
          item_id?: string
          kind?: string | null
          number?: number
          resolved?: boolean
          text?: string
          time_seconds?: number
          user_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_comments_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "video_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_comments_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "video_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      video_items: {
        Row: {
          archived_at: string | null
          capcut_editor_id: string | null
          client_feedback_version: number | null
          client_id: string
          client_review_at: string | null
          created_at: string
          created_by: string | null
          current_version: number
          drive_link: string | null
          editor_id: string | null
          id: string
          status: string
          status_changed_at: string
          title: string
          trashed_at: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          capcut_editor_id?: string | null
          client_feedback_version?: number | null
          client_id: string
          client_review_at?: string | null
          created_at?: string
          created_by?: string | null
          current_version?: number
          drive_link?: string | null
          editor_id?: string | null
          id?: string
          status?: string
          status_changed_at?: string
          title: string
          trashed_at?: string | null
        }
        Update: {
          archived_at?: string | null
          capcut_editor_id?: string | null
          client_feedback_version?: number | null
          client_id?: string
          client_review_at?: string | null
          created_at?: string
          created_by?: string | null
          current_version?: number
          drive_link?: string | null
          editor_id?: string | null
          id?: string
          status?: string
          status_changed_at?: string
          title?: string
          trashed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "video_items_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      video_milestones: {
        Row: {
          client_id: string
          id: string
          reached_at: string
          threshold: number
          video_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          id?: string
          reached_at?: string
          threshold: number
          video_id: string
        }
        Update: {
          client_id?: string
          id?: string
          reached_at?: string
          threshold?: number
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_milestones_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_milestones_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_versions: {
        Row: {
          created_at: string
          file_name: string
          id: string
          item_id: string
          mime_type: string | null
          r2_key: string
          size_bytes: number | null
          source: string
          upload_id: string | null
          upload_status: string
          uploaded_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          id?: string
          item_id: string
          mime_type?: string | null
          r2_key: string
          size_bytes?: number | null
          source?: string
          upload_id?: string | null
          upload_status?: string
          uploaded_by?: string | null
          version: number
        }
        Update: {
          created_at?: string
          file_name?: string
          id?: string
          item_id?: string
          mime_type?: string | null
          r2_key?: string
          size_bytes?: number | null
          source?: string
          upload_id?: string | null
          upload_status?: string
          uploaded_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "video_versions_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "video_items"
            referencedColumns: ["id"]
          },
        ]
      }
      videos: {
        Row: {
          client_id: string
          comments: number | null
          created_at: string
          external_id: string
          hashtags: string[]
          id: string
          likes: number | null
          network: string
          published_at: string | null
          saves: number | null
          shares: number | null
          thumbnail_url: string | null
          title: string | null
          url: string | null
          views: number | null
        }
        ComputedFields: never
        Insert: {
          client_id: string
          comments?: number | null
          created_at?: string
          external_id: string
          hashtags?: string[]
          id?: string
          likes?: number | null
          network: string
          published_at?: string | null
          saves?: number | null
          shares?: number | null
          thumbnail_url?: string | null
          title?: string | null
          url?: string | null
          views?: number | null
        }
        Update: {
          client_id?: string
          comments?: number | null
          created_at?: string
          external_id?: string
          hashtags?: string[]
          id?: string
          likes?: number | null
          network?: string
          published_at?: string | null
          saves?: number | null
          shares?: number | null
          thumbnail_url?: string | null
          title?: string | null
          url?: string | null
          views?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "videos_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      view_as_log: {
        Row: {
          admin_id: string
          client_id: string
          id: string
          started_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          client_id: string
          id?: string
          started_at?: string
        }
        Update: {
          admin_id?: string
          client_id?: string
          id?: string
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "view_as_log_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      website_requests: {
        Row: {
          company: string
          created_at: string
          email: string
          external_id: string
          id: string
          kind: string
          message: string
          name: string
          phone: string
          source: string
          status: string
        }
        ComputedFields: never
        Insert: {
          company?: string
          created_at?: string
          email: string
          external_id: string
          id?: string
          kind: string
          message: string
          name: string
          phone?: string
          source?: string
          status?: string
        }
        Update: {
          company?: string
          created_at?: string
          email?: string
          external_id?: string
          id?: string
          kind?: string
          message?: string
          name?: string
          phone?: string
          source?: string
          status?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      archive_posted_videos: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      chat_open_dm: { Args: { _other: string }; Returns: string }
      chat_room_claimable: { Args: { _room: string }; Returns: boolean }
      chat_unread: {
        Args: Record<PropertyKey, never>
        Returns: {
          room_id: string
          unread: number
        }[]
      }
      claim_invite_link: { Args: { _token: string }; Returns: string }
      client_chat_team: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          id: string
          name: string
        }[]
      }
      client_moment_crew: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          first_name: string
          moment_id: string
        }[]
      }
      client_ranking: {
        Args: {
          _from: string
          _prev_from: string
          _prev_to: string
          _to: string
        }
        Returns: {
          client_id: string
          followers: number
          posts: number
          prev_views: number
          views: number
        }[]
      }
      current_client_id: { Args: Record<PropertyKey, never>; Returns: string }
      has_role: { Args: { _role: string; _user_id: string }; Returns: boolean }
      is_beheerder: { Args: { _user_id: string }; Returns: boolean }
      is_chat_member: {
        Args: { _room: string; _user: string }
        Returns: boolean
      }
      mark_client_notifications_read: {
        Args: { _ids?: string[] }
        Returns: undefined
      }
      note_client: {
        Args: {
          _actor: string
          _client: string
          _comment: string
          _item: string
          _kind: string
          _subject: string
        }
        Returns: undefined
      }
      register_push_device: {
        Args: { p_bundle_id: string; p_platform: string; p_token: string }
        Returns: undefined
      }
      release_invite_link: { Args: { _token: string }; Returns: undefined }
      review_action: {
        Args: {
          _action: string
          _item_id: string
          _note?: string
          _storage_path?: string
        }
        Returns: {
          caption: string | null
          client_id: string
          created_at: string
          created_by: string | null
          external_link: string | null
          id: string
          metricool_post_id: string | null
          metricool_post_uuid: string | null
          networks: string[]
          planned_date: string | null
          source: string
          status: string
          storage_path: string | null
          title: string
        }
        SetofOptions: {
          from: "*"
          to: "review_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      send_client_push_ticket: {
        Args: { _client: string; _detail: string; _kind: string }
        Returns: undefined
      }
      send_team_push_ticket: {
        Args: { _actor: string; _kind: string; _source: string }
        Returns: undefined
      }
      set_video_feedback_editor: {
        Args: { _editor_id: string; _item_id: string }
        Returns: {
          archived_at: string | null
          capcut_editor_id: string | null
          client_feedback_version: number | null
          client_id: string
          client_review_at: string | null
          created_at: string
          created_by: string | null
          current_version: number
          drive_link: string | null
          editor_id: string | null
          id: string
          status: string
          status_changed_at: string
          title: string
          trashed_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "video_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      start_view_as: { Args: { _client: string }; Returns: string }
      touch_user_activity: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      unregister_push_device: { Args: { p_token: string }; Returns: undefined }
      video_client_action: {
        Args: { _action: string; _item_id: string }
        Returns: {
          archived_at: string | null
          capcut_editor_id: string | null
          client_feedback_version: number | null
          client_id: string
          client_review_at: string | null
          created_at: string
          created_by: string | null
          current_version: number
          drive_link: string | null
          editor_id: string | null
          id: string
          status: string
          status_changed_at: string
          title: string
          trashed_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "video_items"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      video_client_max_version: { Args: { _item_id: string }; Returns: number }
      video_client_visible: { Args: { _item_id: string }; Returns: boolean }
      video_feedback_tasks: { Args: { _item_id: string }; Returns: undefined }
      visible_profiles: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          id: string
          name: string
        }[]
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
    Enums: {},
  },
} as const
