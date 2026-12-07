import { NextRequest, NextResponse } from 'next/server';
import axios from 'axios';

const GOOGLE_API_KEY = process.env.GOOGLE_MAPS_API_KEY!;
const ROUTES_MATRIX_URL =
  'https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix';

interface RouteMatrixElement {
  originIndex?: number;
  destinationIndex?: number;
  status?: { code?: number; message?: string };
  condition?: string;
  distanceMeters?: number;
  duration?: string;
  localizedValues?: {
    distance?: { text?: string };
    duration?: { text?: string };
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const origin = searchParams.get('origin');
  const destination = searchParams.get('destination');

  if (!origin || !destination) {
    return NextResponse.json(
      { error: 'Missing origin or destination' },
      { status: 400 }
    );
  }

  if (!GOOGLE_API_KEY) {
    return NextResponse.json(
      { error: 'Missing GOOGLE_MAPS_API_KEY' },
      { status: 500 }
    );
  }

  try {
    const response = await axios.post<RouteMatrixElement[]>(
      ROUTES_MATRIX_URL,
      {
        origins: [{ waypoint: { address: origin } }],
        destinations: [{ waypoint: { address: destination } }],
        travelMode: 'DRIVE',
        routingPreference: 'TRAFFIC_AWARE',
        units: 'IMPERIAL',
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': GOOGLE_API_KEY,
          'X-Goog-FieldMask':
            'originIndex,destinationIndex,status,condition,distanceMeters,duration,localizedValues',
        },
      }
    );

    const elements = Array.isArray(response.data) ? response.data : [];
    const first = elements[0];

    return NextResponse.json(
      {
        distanceMeters: first?.distanceMeters ?? null,
        duration: first?.duration ?? null,
        distanceText: first?.localizedValues?.distance?.text ?? null,
        durationText: first?.localizedValues?.duration?.text ?? null,
        condition: first?.condition ?? null,
        matrix: elements,
      },
      { status: 200 }
    );
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const googleError = error.response?.data;
      console.error('Routes API failed:', {
        status: error.response?.status,
        data: googleError,
      });

      return NextResponse.json(
        {
          error: 'Error fetching distance from Google Routes API',
          status: error.response?.status ?? 500,
          details: googleError ?? error.message,
        },
        { status: 500 }
      );
    }

    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Unexpected server error' },
      { status: 500 }
    );
  }
}
